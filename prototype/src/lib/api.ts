import type { AccountSet, ArchiveVersion, Client, ClientContact, Contract, FilingTask, FixedAsset, FollowUp, Invoice, Lead, Member, PayrollRun, Plan, PlatformBill, PlatformPayment, PlatformTenantRow, PlatformUsageRow, Receivable, RiskEvent, RoleKey, Shareholder, Voucher } from '../types'

const defaultApiHost = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : '127.0.0.1'
export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || `http://${defaultApiHost}:8000/api/v1`
const TOKEN_KEY = 'fintax_api_token'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export interface ApiSession {
  accessToken: string
  tokenType: string
  expiresIn?: number
  sessionId?: string
  user: { id: string; tenantId: string; name: string; phone: string; role: RoleKey; status: string; department: string }
  tenant: { id: string; name: string; taxNo: string; region: string; status: string; plan: string }
}

export function getApiToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function clearApiToken() {
  localStorage.removeItem(TOKEN_KEY)
}

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        })
        if (!response.ok) return null
        const session = (await response.json()) as ApiSession
        localStorage.setItem(TOKEN_KEY, session.accessToken)
        return session.accessToken
      } catch {
        return null
      } finally {
        refreshPromise = null
      }
    })()
  }
  return refreshPromise
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null, allowRefresh = true): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 12000)
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    })
    if (!response.ok) {
      let message = `请求失败（${response.status}）`
      try {
        const body = await response.json()
        message = body?.detail || body?.error?.message || message
      } catch { /* ignore */ }
      const canRefresh = token && allowRefresh && response.status === 401 && path !== '/auth/refresh' && path !== '/auth/login' && path !== '/auth/logout'
      if (canRefresh) {
        const refreshed = await refreshAccessToken()
        if (refreshed) return request<T>(path, options, refreshed, false)
      }
      if (response.status === 401 && token) {
        clearApiToken()
        window.dispatchEvent(new CustomEvent('fintax:unauthorized'))
      }
      throw new ApiError(message, response.status)
    }
    if (response.status === 204) return undefined as T
    return response.json() as Promise<T>
  } finally {
    window.clearTimeout(timer)
  }
}

async function fetchWithAuth(url: string, options: RequestInit = {}, allowRefresh = true): Promise<Response> {
  const token = getApiToken()
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })
  if (response.status === 401 && allowRefresh) {
    const refreshed = await refreshAccessToken()
    if (refreshed) return fetchWithAuth(url, options, false)
    clearApiToken()
    window.dispatchEvent(new CustomEvent('fintax:unauthorized'))
  }
  return response
}

export const getSetupStatusApi = () => request<{ initialized: boolean; localResetEnabled: boolean }>('/auth/setup-status')

function rememberSession(session: ApiSession) {
  localStorage.setItem(TOKEN_KEY, session.accessToken)
  return session
}

export async function setupApi(payload: { tenantName: string; tenantTaxNo: string; adminName: string; adminPhone: string; adminPassword: string }): Promise<ApiSession> {
  return rememberSession(await request<ApiSession>('/auth/setup', { method: 'POST', body: JSON.stringify(payload) }))
}

export async function localAdminLoginApi(): Promise<ApiSession> {
  return rememberSession(await request<ApiSession>('/auth/local-admin-session', { method: 'POST' }))
}

export async function localResetApi(adminPhone: string, adminPassword: string): Promise<ApiSession> {
  return rememberSession(await request<ApiSession>('/auth/local-reset', { method: 'POST', body: JSON.stringify({ adminPhone, adminPassword }) }))
}

export const getMeApi = () => request<ApiSession>('/auth/me', {}, getApiToken())

export async function loginApi(phone: string, password: string): Promise<ApiSession> {
  return rememberSession(await request<ApiSession>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone, password }),
  }))
}

export async function logoutApi(): Promise<void> {
  try {
    await request<{ message: string }>('/auth/logout', { method: 'POST', body: '{}' }, getApiToken(), false)
  } finally {
    clearApiToken()
  }
}

export interface SessionApi {
  id: string
  ipAddress: string
  userAgent: string
  createdAt: string
  lastSeenAt: string
  expiresAt: string
  current: boolean
}

export const getSessionsApi = () => request<SessionApi[]>('/auth/sessions', {}, getApiToken())
export const revokeSessionApi = (id: string) => request<{ message: string }>(`/auth/sessions/${id}`, { method: 'DELETE' }, getApiToken())
export const changePasswordApi = (currentPassword: string, newPassword: string) => request<{ message: string }>('/auth/password/change', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }, getApiToken())
export const forgotPasswordApi = (phone: string) => request<{ message: string; devResetToken?: string | null }>('/auth/password/forgot', { method: 'POST', body: JSON.stringify({ phone }) })
export const resetPasswordApi = (token: string, newPassword: string) => request<{ message: string }>('/auth/password/reset', { method: 'POST', body: JSON.stringify({ token, newPassword }) })

export interface DashboardSummaryApi {
  serviceClients: number
  monthlyFee: number
  pendingFilings: number
  openRisks: number
  outstanding: number
  invoiceCount: number
  receiptTotal: number
}

export interface DashboardTrendPointApi { month: string; revenue: number; collection: number }

export const getDashboardSummaryApi = () => request<DashboardSummaryApi>('/dashboard/summary', {}, getApiToken())
export const getDashboardTrendApi = () => request<DashboardTrendPointApi[]>('/dashboard/trend', {}, getApiToken())
export const getClientsApi = () => request<Client[]>('/clients', {}, getApiToken())
export const deleteClientApi = (id: string) => request<{ message: string }>(`/clients/${id}`, { method: 'DELETE' }, getApiToken())
export const createClientApi = (payload: Record<string, unknown>) => request<Client>('/clients', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const getClient360Api = (id: string) => request<Record<string, unknown>>(`/clients/${id}/360`, {}, getApiToken())

export const getContractsApi = () => request<Contract[]>('/contracts', {}, getApiToken())
export const getContractApi = (id: string) => request<Contract>(`/contracts/${id}`, {}, getApiToken())
export const createContractApi = (payload: Record<string, unknown>) => request<Contract>('/contracts', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const activateContractApi = (id: string) => request<Contract>(`/contracts/${id}/activate`, { method: 'POST' }, getApiToken())
export const rejectContractApi = (id: string, reason = '') => request<Contract>(`/contracts/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }, getApiToken())

export const getReceivablesApi = () => request<Receivable[]>('/receivables', {}, getApiToken())
export const recordReceiptApi = (id: string, amount: number, channel = '微信支付') => request<Record<string, unknown>>(`/receivables/${id}/receipts`, { method: 'POST', body: JSON.stringify({ amount, channel }) }, getApiToken())

export const getInvoicesApi = () => request<Invoice[]>('/invoices', {}, getApiToken())
export const getInvoiceApi = (id: string) => request<Invoice>(`/invoices/${id}`, {}, getApiToken())
export const createInvoiceApi = (payload: Record<string, unknown>) => request<Invoice>('/invoices', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const submitInvoiceApi = (id: string) => request<Invoice>(`/invoices/${id}/submit`, { method: 'POST' }, getApiToken())
export const approveInvoiceApi = (id: string) => request<Invoice>(`/invoices/${id}/approve`, { method: 'POST' }, getApiToken())
export const redFlushInvoiceApi = (id: string) => request<Invoice>(`/invoices/${id}/red-flush`, { method: 'POST' }, getApiToken())
export const voidInvoiceApi = (id: string) => request<Invoice>(`/invoices/${id}/void`, { method: 'POST' }, getApiToken())

export const getAccountSetsApi = () => request<AccountSet[]>('/account-sets', {}, getApiToken())
export const getVouchersApi = () => request<Voucher[]>('/vouchers', {}, getApiToken())
export const createAccountSetApi = (payload: Record<string, unknown>) => request<AccountSet>('/account-sets', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const closeAccountSetApi = (id: string) => request<AccountSet>(`/account-sets/${id}/close`, { method: 'POST' }, getApiToken())
export const batchCloseAccountSetsApi = (ids: string[]) => request<{ closed: number; failed: { id: string; name?: string; reason: string }[] }>('/account-sets/batch-close', { method: 'POST', body: JSON.stringify({ ids }) }, getApiToken())
export const reverseVoucherApi = (id: string) => request<Voucher>(`/vouchers/${id}/reverse`, { method: 'POST' }, getApiToken())
export const createVoucherApi = (accountSetId: string, payload: Record<string, unknown>) => request<Voucher>(`/account-sets/${accountSetId}/vouchers`, { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const reviewVoucherApi = (id: string) => request<Voucher>(`/vouchers/${id}/review`, { method: 'POST' }, getApiToken())
export const postVoucherApi = (id: string) => request<Voucher>(`/vouchers/${id}/post`, { method: 'POST' }, getApiToken())

export const getFilingsApi = () => request<FilingTask[]>('/tax/filings', {}, getApiToken())
export const precheckFilingApi = (id: string) => request<{ passed: boolean; issues: string[]; checks: string[] }>(`/tax/filings/${id}/precheck`, { method: 'POST' }, getApiToken())
export const submitFilingApi = (id: string) => request<FilingTask>(`/tax/filings/${id}/submit`, { method: 'POST' }, getApiToken())

export const getRisksApi = () => request<RiskEvent[]>('/risks', {}, getApiToken())
export const handleRiskApi = (id: string, status: string, note = '') => request<RiskEvent>(`/risks/${id}/handle`, { method: 'POST', body: JSON.stringify({ status, note }) }, getApiToken())

export const getPlansApi = () => request<Plan[]>('/platform/plans', {}, getApiToken())
export const getBillsApi = () => request<Record<string, unknown>[]>('/platform/bills', {}, getApiToken())
export const createSubscriptionApi = (planId: string, cycle: 'month' | 'year') => request<Record<string, unknown>>('/platform/subscriptions', { method: 'POST', body: JSON.stringify({ planId, cycle }) }, getApiToken())
export const payBillApi = (billId: string, channel = '微信支付') => request<Record<string, unknown>>(`/platform/bills/${billId}/pay?channel=${encodeURIComponent(channel)}`, { method: 'POST' }, getApiToken())

export interface WorkspaceData {
  clients: Client[]
  contracts: Contract[]
  receivables: Receivable[]
  invoices: Invoice[]
  filings: FilingTask[]
  risks: RiskEvent[]
  accountSets: AccountSet[]
  vouchers: Voucher[]
}

export async function loadWorkspaceApi(): Promise<WorkspaceData> {
  const token = getApiToken()
  const [clients, contracts, receivables, invoices, filings, risks, accountSets, vouchers] = await Promise.all([
    request<Client[]>('/clients', {}, token),
    request<Contract[]>('/contracts', {}, token),
    request<Receivable[]>('/receivables', {}, token),
    request<Invoice[]>('/invoices', {}, token),
    request<FilingTask[]>('/tax/filings', {}, token),
    request<RiskEvent[]>('/risks', {}, token),
    request<AccountSet[]>('/account-sets', {}, token),
    request<Voucher[]>('/vouchers', {}, token),
  ])
  return { clients, contracts, receivables, invoices, filings, risks, accountSets, vouchers }
}


async function requestForm<T>(path: string, formData: FormData, _token?: string | null): Promise<T> {
  const response = await fetchWithAuth(`${API_BASE}${path}`, {
    method: 'POST',
    body: formData,
  })
  if (!response.ok) {
    let message = `请求失败（${response.status}）`
    try { const body = await response.json(); message = body?.detail || message } catch { /* ignore */ }
    throw new ApiError(message, response.status)
  }
  return response.json() as Promise<T>
}

export interface CredentialApi {
  id: string
  clientId: string
  bizType: string
  loginMode: string
  identity: string
  accountMasked: string
  status: string
  lastUsedAt: string | null
}

export const getCredentialsApi = (clientId: string) => request<CredentialApi[]>(`/clients/${clientId}/credentials`, {}, getApiToken())
export const createCredentialApi = (clientId: string, payload: Record<string, unknown>) => request<CredentialApi>(`/clients/${clientId}/credentials`, { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const updateCredentialApi = (id: string, payload: Record<string, unknown>) => request<CredentialApi>(`/credentials/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, getApiToken())
export const deleteCredentialApi = (id: string) => request<{ message: string }>(`/credentials/${id}`, { method: 'DELETE' }, getApiToken())
export const revealCredentialApi = (credentialId: string) => request<{ account: string; password: string }>(`/credentials/${credentialId}/reveal`, { method: 'POST' }, getApiToken())

export interface ArchiveApi {
  id: string
  clientId: string
  clientName: string
  category: string
  name: string
  sizeBytes: number
  expiry: string
  uploader: string
  currentVersion: number
  createdAt: string
}

export const getArchivesApi = () => request<ArchiveApi[]>('/archives', {}, getApiToken())
export const uploadArchiveApi = (file: File, clientId: string, category: string, expiry = '') => {
  const form = new FormData()
  form.append('file', file)
  form.append('client_id', clientId)
  form.append('category', category)
  form.append('expiry', expiry)
  return requestForm<ArchiveApi>('/archives/upload', form, getApiToken())
}
export async function downloadArchiveApi(id: string): Promise<Blob> {
  const response = await fetchWithAuth(`${API_BASE}/archives/${id}/download`)
  if (!response.ok) throw new ApiError('档案下载失败', response.status)
  return response.blob()
}
export const deleteArchiveApi = (id: string) => request<{ message: string }>(`/archives/${id}`, { method: 'DELETE' }, getApiToken())

export interface AiActionApi {
  id: string
  conversationId: string
  toolCode: string
  input: Record<string, unknown>
  proposal: Record<string, unknown>
  riskLevel: string
  status: string
  approvedBy: string | null
  executedAt: string | null
  createdAt: string
  auditTrace: Record<string, unknown>
}

export const createAiActionApi = (payload: { conversationId?: string; toolCode: string; input?: Record<string, unknown>; proposal?: Record<string, unknown>; riskLevel?: string }) =>
  request<AiActionApi>('/ai/actions', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const listAiActionsApi = () => request<AiActionApi[]>('/ai/actions', {}, getApiToken())
export const decideAiActionApi = (id: string, decision: 'approve' | 'reject', note = '') =>
  request<AiActionApi>(`/ai/actions/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision, note }) }, getApiToken())


export const getFixedAssetsApi = (clientId?: string) => request<FixedAsset[]>(`/fixed-assets${clientId ? `?client_id=${encodeURIComponent(clientId)}` : ''}`, {}, getApiToken())
export const depreciateAssetsApi = (clientId: string, period: string) => request<{ amount: number; assetCount: number; voucherId: string }>('/fixed-assets/depreciate', { method: 'POST', body: JSON.stringify({ clientId, period }) }, getApiToken())
export const createFixedAssetApi = (payload: Record<string, unknown>) => request<FixedAsset>('/fixed-assets', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const disposeFixedAssetApi = (id: string, payload: Record<string, unknown>) => request<{ assetId: string; disposalVoucherId: string; netBookValue: number; gainLoss: number }>(`/fixed-assets/${id}/dispose`, { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const getPayrollRunsApi = () => request<PayrollRun[]>('/payroll-runs', {}, getApiToken())
export const calculatePayrollApi = (clientId: string, period: string) => request<PayrollRun>('/payroll-runs/calculate', { method: 'POST', body: JSON.stringify({ clientId, period }) }, getApiToken())
export const postPayrollApi = (runId: string) => request<PayrollRun>(`/payroll-runs/${runId}/post`, { method: 'POST' }, getApiToken())
export const getTrialBalanceApi = (accountSetId: string) => request<{ rows: { account: string; debit: number; credit: number; balance: number }[]; debitTotal: number; creditTotal: number; balanced: boolean }>(`/account-sets/${accountSetId}/reports/trial-balance`, {}, getApiToken())


export const getIncomeStatementApi = (accountSetId: string) => request<{ revenue: number; expense: number; profit: number; rows: { account: string; type: string; amount: number }[] }>(`/account-sets/${accountSetId}/reports/income-statement`, {}, getApiToken())
export interface BalanceSheetApi { assets: number; liabilities: number; equity: number; balanced: boolean; rows: { category: string; item: string; amount: number }[] }
export interface CashFlowApi { operating: number; investing: number; financing: number; net: number; rows: { category: string; item: string; amount: number }[] }
export const getBalanceSheetApi = (accountSetId: string) => request<BalanceSheetApi>(`/account-sets/${accountSetId}/reports/balance-sheet`, {}, getApiToken())
export const getCashFlowApi = (accountSetId: string) => request<CashFlowApi>(`/account-sets/${accountSetId}/reports/cash-flow`, {}, getApiToken())


export const getPlatformTenantsApi = () => request<PlatformTenantRow[]>('/platform/tenants', {}, getApiToken())
export const getPlatformUsageApi = () => request<PlatformUsageRow[]>('/platform/usage', {}, getApiToken())
export const updateTenantStatusApi = (tenantId: string, status: string) => request<PlatformTenantRow>(`/platform/tenants/${tenantId}/status`, { method: 'POST', body: JSON.stringify({ status }) }, getApiToken())
export const createPlatformTenantApi = (payload: Record<string, unknown>) => request<PlatformTenantRow>('/platform/tenants', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())


export const getContactsApi = (clientId: string) => request<ClientContact[]>(`/clients/${clientId}/contacts`, {}, getApiToken())
export const createContactApi = (clientId: string, payload: Record<string, unknown>) => request<ClientContact>(`/clients/${clientId}/contacts`, { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const deleteContactApi = (id: string) => request<{ message: string }>(`/client-contacts/${id}`, { method: 'DELETE' }, getApiToken())
export const getShareholdersApi = (clientId: string) => request<Shareholder[]>(`/clients/${clientId}/shareholders`, {}, getApiToken())
export const createShareholderApi = (clientId: string, payload: Record<string, unknown>) => request<Shareholder>(`/clients/${clientId}/shareholders`, { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const deleteShareholderApi = (id: string) => request<{ message: string }>(`/shareholders/${id}`, { method: 'DELETE' }, getApiToken())


export const getMembersApi = () => request<Member[]>('/org/members', {}, getApiToken())
export const createMemberApi = (payload: Record<string, unknown>) => request<Member>('/org/members', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const updateMemberApi = (id: string, payload: Record<string, unknown>) => request<Member>(`/org/members/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, getApiToken())
export const getDepartmentsApi = () => request<{ name: string; count: number }[]>('/org/departments', {}, getApiToken())
export const getRoleStatsApi = () => request<{ role: string; name: string; count: number }[]>('/org/roles', {}, getApiToken())
export interface AuditLogApi { id: string; actorName: string; action: string; objectType: string; objectId: string; detail: Record<string, unknown>; createdAt: string }
export const getAuditLogsApi = () => request<AuditLogApi[]>('/org/audit-logs', {}, getApiToken())
export interface SettingApi { key: string; value: Record<string, unknown>; updatedAt: string | null }
export const getSettingApi = (key: string) => request<SettingApi>(`/settings/${encodeURIComponent(key)}`, {}, getApiToken())
export const putSettingApi = (key: string, value: Record<string, unknown>) => request<SettingApi>(`/settings/${encodeURIComponent(key)}`, { method: 'PUT', body: JSON.stringify({ value }) }, getApiToken())
export interface SupportTicketApi { id: string; subject: string; content: string; status: string; priority: string; createdBy: string; createdAt: string; updatedAt: string }
export const getSupportTicketsApi = () => request<SupportTicketApi[]>('/support/tickets', {}, getApiToken())
export const createSupportTicketApi = (payload: Record<string, unknown>) => request<SupportTicketApi>('/support/tickets', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const updateSupportTicketApi = (id: string, status: string) => request<SupportTicketApi>(`/support/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }, getApiToken())
export const getLeadsApi = () => request<Lead[]>('/crm/leads', {}, getApiToken())
export const createLeadApi = (payload: Record<string, unknown>) => request<Lead>('/crm/leads', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const updateLeadApi = (id: string, payload: Record<string, unknown>) => request<Lead>(`/crm/leads/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, getApiToken())
export const deleteLeadApi = (id: string) => request<{ message: string }>(`/crm/leads/${id}`, { method: 'DELETE' }, getApiToken())
export const getFollowUpsApi = () => request<FollowUp[]>('/crm/follow-ups', {}, getApiToken())
export const createFollowUpApi = (payload: Record<string, unknown>) => request<FollowUp>('/crm/follow-ups', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())


export const selectInvoiceApi = (id: string) => request<Invoice>(`/invoices/${id}/select`, { method: 'POST' }, getApiToken())
export const authenticateInvoiceApi = (id: string) => request<Invoice>(`/invoices/${id}/authenticate`, { method: 'POST' }, getApiToken())
export const batchSelectInvoicesApi = (ids: string[]) => request<Invoice[]>('/invoices/batch-select', { method: 'POST', body: JSON.stringify({ ids }) }, getApiToken())
export const renewContractApi = (id: string, payload: Record<string, unknown>) => request<Contract>(`/contracts/${id}/renew`, { method: 'POST', body: JSON.stringify(payload) }, getApiToken())


export interface AiChatMetaApi {
  provider: string
  providerLabel: string
  model: string
  mode: string
  fallback: boolean
  error: string | null
}

export interface AiChatApiResponse {
  answer: string
  citations: { title: string; source: string; snippet: string }[]
  action: AiActionApi | null
  meta?: AiChatMetaApi | null
}

export interface AiStatusApi {
  provider: string
  providerLabel: string
  model: string
  baseUrl: string
  mode: string
  configured: boolean
  reachable: boolean | null
  localAvailable: boolean
  localModels: string[]
  hasApiKey: boolean
  error: string | null
}

export interface AiConfigApi {
  provider: string
  providerLabel: string
  baseUrl: string
  model: string
  temperature: number
  maxTokens: number
  hasApiKey: boolean
  apiKeyMasked: string
  mode: string
  configured: boolean
  updatedAt: string | null
}

export interface AiConfigTestApi {
  ok: boolean
  provider: string
  providerLabel: string
  model: string
  latencyMs: number
  reply: string
  error: string | null
}

export const getAiStatusApi = (probe = false) => request<AiStatusApi>(`/ai/status${probe ? '?probe=true' : ''}`, {}, getApiToken())
export const getAiConfigApi = () => request<AiConfigApi>('/ai/config', {}, getApiToken())
export const saveAiConfigApi = (payload: { provider?: string; baseUrl?: string; model?: string; apiKey?: string; temperature?: number; maxTokens?: number }) =>
  request<AiConfigApi>('/ai/config', { method: 'PUT', body: JSON.stringify(payload) }, getApiToken())
export const testAiConfigApi = (payload: { provider?: string; baseUrl?: string; model?: string; apiKey?: string; message?: string } = {}) =>
  request<AiConfigTestApi>('/ai/config/test', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const getAiModelsApi = (baseUrl = '') => request<{ provider: string; models: string[] }>(`/ai/models${baseUrl ? `?base_url=${encodeURIComponent(baseUrl)}` : ''}`, {}, getApiToken())

export const getKnowledgeApi = () => request<{ id: string; title: string; content: string; source: string; tags: string[]; version: string }[]>('/ai/knowledge', {}, getApiToken())
export const aiChatApi = (message: string, conversationId = 'demo') => request<AiChatApiResponse>('/ai/chat', { method: 'POST', body: JSON.stringify({ message, conversationId }) }, getApiToken())


export const getArchiveVersionsApi = (documentId: string) => request<ArchiveVersion[]>(`/archives/${documentId}/versions`, {}, getApiToken())
export const uploadArchiveVersionApi = (documentId: string, file: File, note = '') => {
  const form = new FormData()
  form.append('file', file)
  form.append('note', note)
  return requestForm<ArchiveVersion>(`/archives/${documentId}/versions`, form, getApiToken())
}
export async function downloadArchiveVersionApi(documentId: string, version: number): Promise<Blob> {
  const response = await fetchWithAuth(`${API_BASE}/archives/${documentId}/versions/${version}/download`)
  if (!response.ok) throw new ApiError('版本下载失败', response.status)
  return response.blob()
}


export const getPlatformBillsApi = () => request<PlatformBill[]>('/platform/admin/bills', {}, getApiToken())
export const payPlatformBillApi = (id: string, channel = '微信支付') => request<PlatformPayment>(`/platform/admin/bills/${id}/pay?channel=${encodeURIComponent(channel)}`, { method: 'POST' }, getApiToken())
export const getPlatformPaymentsApi = () => request<PlatformPayment[]>('/platform/admin/payments', {}, getApiToken())


// Business workflows added in this iteration
export const getRecycleClientsApi = () => request<Client[]>('/clients/recycle', {}, getApiToken())
export const restoreClientApi = (id: string) => request<Client>(`/clients/${id}/restore`, { method: 'POST' }, getApiToken())
export const purgeClientApi = (id: string) => request<{ message: string }>(`/clients/${id}/purge`, { method: 'DELETE' }, getApiToken())
export const requestChurnApi = (id: string) => request<Client>(`/clients/${id}/churn-request`, { method: 'POST' }, getApiToken())
export const confirmChurnApi = (id: string) => request<Client>(`/clients/${id}/churn`, { method: 'POST' }, getApiToken())
export const restoreServiceApi = (id: string) => request<Client>(`/clients/${id}/restore-service`, { method: 'POST' }, getApiToken())

export interface WorkOrderApi {
  id: string
  contractId: string | null
  clientId: string
  clientName: string
  no: string
  project: string
  step: string
  progress: number
  owner: string
  type: string
  status: string
  dueDate: string | null
  note: string
  createdAt: string
}
export const getWorkOrdersApi = () => request<WorkOrderApi[]>('/work-orders', {}, getApiToken())
export const createWorkOrderApi = (payload: Record<string, unknown>) => request<WorkOrderApi>('/work-orders', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const updateWorkOrderApi = (id: string, payload: Record<string, unknown>) => request<WorkOrderApi>(`/work-orders/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, getApiToken())

export interface DocIntakeApi {
  id: string
  clientId: string
  clientName: string
  batchNo: string
  method: string
  count: number
  handler: string
  status: string
  receivedAt: string
  note: string
  createdAt: string
}
export const getDocIntakesApi = () => request<DocIntakeApi[]>('/doc-intake', {}, getApiToken())
export const createDocIntakeApi = (payload: Record<string, unknown>) => request<DocIntakeApi>('/doc-intake', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const updateDocIntakeApi = (id: string, payload: Record<string, unknown>) => request<DocIntakeApi>(`/doc-intake/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, getApiToken())

export interface ComplianceTaskApi {
  id: string
  clientId: string
  clientName: string
  type: string
  year: number
  status: string
  assignee: string
  deadline: string | null
  receiptNo: string | null
  note: string
  createdAt: string
  updatedAt: string
}
export const getComplianceTasksApi = (type?: string, year?: number) => request<ComplianceTaskApi[]>(`/compliance-tasks${type ? `?type=${encodeURIComponent(type)}${year ? `&year=${year}` : ''}` : ''}`, {}, getApiToken())
export const generateComplianceTasksApi = (type: string, year: number) => request<{ type: string; year: number; created: number }>(`/compliance-tasks/generate?type=${encodeURIComponent(type)}&year=${year}`, { method: 'POST' }, getApiToken())
export const updateComplianceTaskApi = (id: string, payload: Record<string, unknown>) => request<ComplianceTaskApi>(`/compliance-tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, getApiToken())

export const writeOffReceivableApi = (id: string, note = '') => request<Receivable>(`/receivables/${id}/write-off`, { method: 'POST', body: JSON.stringify({ note }) }, getApiToken())
export const refundReceivableApi = (id: string, amount: number, note = '') => request<Receivable>(`/receivables/${id}/refund`, { method: 'POST', body: JSON.stringify({ amount, note }) }, getApiToken())
export const scanRisksApi = () => request<{ created: number; scanned: number }>('/risks/scan', { method: 'POST' }, getApiToken())


export interface MigrationBatchApi {
  id: string
  clientId: string
  clientName: string
  batchNo: string
  type: string
  filename: string
  status: string
  rowCount: number
  errorCount: number
  report: { check: string; result: string; message: string }[]
  createdAt: string
  committedAt: string | null
}
export const getMigrationsApi = () => request<MigrationBatchApi[]>('/migrations', {}, getApiToken())
export const createMigrationApi = (payload: Record<string, unknown>) => request<MigrationBatchApi>('/migrations', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const commitMigrationApi = (id: string) => request<MigrationBatchApi>(`/migrations/${id}/commit`, { method: 'POST' }, getApiToken())


export interface MobileActivationApi {
  clientId: string
  clientName: string
  contact: string
  status: string
  activatedAt: string | null
  lastLoginAt: string | null
  activatedBy: string
}
export const getMobileActivationsApi = () => request<MobileActivationApi[]>('/mobile-activations', {}, getApiToken())
export const activateMobileApi = (clientId: string) => request<MobileActivationApi>(`/mobile-activations/${clientId}/activate`, { method: 'POST' }, getApiToken())
export const deactivateMobileApi = (clientId: string) => request<MobileActivationApi>(`/mobile-activations/${clientId}/deactivate`, { method: 'POST' }, getApiToken())
export const batchActivateMobileApi = (clientIds: string[]) => request<{ activated: number }>('/mobile-activations/batch-activate', { method: 'POST', body: JSON.stringify({ clientIds }) }, getApiToken())


export interface ServiceProfileApi { clientId: string; data: Record<string, string>; completeness: number; updatedAt: string | null }
export const getServiceProfileApi = (clientId: string) => request<ServiceProfileApi>(`/clients/${clientId}/service-profile`, {}, getApiToken())
export const putServiceProfileApi = (clientId: string, data: Record<string, string>) => request<ServiceProfileApi>(`/clients/${clientId}/service-profile`, { method: 'PUT', body: JSON.stringify({ data }) }, getApiToken())


export interface BusinessProfileApi { clientId: string; data: Record<string, string>; updatedAt: string | null }
export const getBusinessProfileApi = (clientId: string) => request<BusinessProfileApi>(`/clients/${clientId}/business-profile`, {}, getApiToken())
export const putBusinessProfileApi = (clientId: string, data: Record<string, string>) => request<BusinessProfileApi>(`/clients/${clientId}/business-profile`, { method: 'PUT', body: JSON.stringify({ data }) }, getApiToken())


export interface CustomRoleApi { id: string; name: string; description: string; permissions: string[]; status: string; createdAt: string; updatedAt: string }
export const getCustomRolesApi = () => request<CustomRoleApi[]>('/org/custom-roles', {}, getApiToken())
export const createCustomRoleApi = (payload: Record<string, unknown>) => request<CustomRoleApi>('/org/custom-roles', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const updateCustomRoleApi = (id: string, payload: Record<string, unknown>) => request<CustomRoleApi>(`/org/custom-roles/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, getApiToken())
export const deleteCustomRoleApi = (id: string) => request<{ message: string }>(`/org/custom-roles/${id}`, { method: 'DELETE' }, getApiToken())


export const getArchivePresignedUrlApi = (id: string) => request<{ url: string; expiresIn: number; mode: string }>(`/archives/${id}/presign`, { method: 'POST' }, getApiToken())


export const ocrExtractApi = (file: File) => {
  const form = new FormData()
  form.append('file', file)
  return requestForm<{ filename: string; text: string; provider: string; pages: number }>('/ocr/extract', form, getApiToken())
}


export interface AiConversationApi { id: string; title: string; createdAt: string; updatedAt: string }
export interface AiConversationMessageApi { id: string; conversationId: string; role: string; content: string; citations: { title: string; source: string; snippet?: string }[]; actionId: string | null; createdAt: string }
export interface AiConversationReplyApi { conversationId: string; messageId: string; answer: string; citations: { title: string; source: string; snippet?: string }[]; action: AiActionApi | null; meta?: AiChatMetaApi | null }
export const getAiConversationsApi = () => request<AiConversationApi[]>('/ai/conversations', {}, getApiToken())
export const createAiConversationApi = (title = '新对话') => request<AiConversationApi>('/ai/conversations', { method: 'POST', body: JSON.stringify({ title }) }, getApiToken())
export const getAiConversationMessagesApi = (id: string) => request<AiConversationMessageApi[]>(`/ai/conversations/${id}/messages`, {}, getApiToken())
export const sendAiConversationMessageApi = (id: string, content: string) => request<AiConversationReplyApi>(`/ai/conversations/${id}/messages`, { method: 'POST', body: JSON.stringify({ content }) }, getApiToken())


export interface InventoryItemApi { id: string; clientId: string; clientName: string; sku: string; name: string; unit: string; method: string; quantity: number; unitCost: number; amount: number; updatedAt: string }
export interface InventoryMovementApi { id: string; itemId: string; direction: string; quantity: number; unitCost: number; amount: number; date: string; note: string; createdAt: string }
export const getInventoryItemsApi = (clientId?: string) => request<InventoryItemApi[]>(`/inventory/items${clientId ? `?client_id=${encodeURIComponent(clientId)}` : ''}`, {}, getApiToken())
export const createInventoryItemApi = (payload: Record<string, unknown>) => request<InventoryItemApi>('/inventory/items', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const getInventoryMovementsApi = (itemId: string) => request<InventoryMovementApi[]>(`/inventory/items/${itemId}/movements`, {}, getApiToken())
export const createInventoryMovementApi = (itemId: string, payload: Record<string, unknown>) => request<InventoryMovementApi>(`/inventory/items/${itemId}/movements`, { method: 'POST', body: JSON.stringify(payload) }, getApiToken())

export interface BankStatementApi { id: string; clientId: string; clientName: string; accountName: string; accountNo: string; period: string; filename: string; rows: Record<string, unknown>[]; matchedCount: number; status: string; createdAt: string }
export const getBankStatementsApi = () => request<BankStatementApi[]>('/bank-statements', {}, getApiToken())
export const createBankStatementApi = (payload: Record<string, unknown>) => request<BankStatementApi>('/bank-statements', { method: 'POST', body: JSON.stringify(payload) }, getApiToken())
export const matchBankStatementApi = (id: string) => request<BankStatementApi>(`/bank-statements/${id}/match`, { method: 'POST' }, getApiToken())

export const getAuxiliaryReportApi = (accountSetId: string, auxType?: string) => request<{ rows: { auxType: string; auxName: string; debit: number; credit: number; balance: number }[]; total: number }>(`/account-sets/${accountSetId}/reports/auxiliary${auxType ? `?aux_type=${encodeURIComponent(auxType)}` : ''}`, {}, getApiToken())
