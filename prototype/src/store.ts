import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AccountSet, AiMessage, Client, Contract, FilingTask, Invoice, Receivable, RiskEvent, RoleKey, Voucher } from './types'
import type { ApiSession, WorkspaceData } from './lib/api'
import { decideAiActionApi, logoutApi } from './lib/api'

export type Toast = { id: number; title: string; description?: string; tone?: 'success' | 'info' | 'warning' | 'error' }

interface AppState {
  loggedIn: boolean
  apiMode: boolean
  apiToken: string | null
  tenantId: string
  userName: string
  userPhone: string
  tenantName: string
  tenantTaxNo: string
  role: RoleKey
  aiOpen: boolean
  aiMessages: AiMessage[]
  toasts: Toast[]
  clients: Client[]
  contracts: Contract[]
  receivables: Receivable[]
  invoices: Invoice[]
  filings: FilingTask[]
  risks: RiskEvent[]
  accountSets: AccountSet[]
  vouchers: Voucher[]
  login: (role: RoleKey, name?: string) => void
  setApiSession: (session: ApiSession) => void
  hydrate: (data: WorkspaceData) => void
  logout: () => void
  setRole: (role: RoleKey) => void
  setAiOpen: (open: boolean) => void
  addAiMessage: (message: AiMessage) => void
  updateAiAction: (messageId: string, status: '待审批' | '已批准' | '已拒绝') => void
  decideAiAction: (messageId: string, decision: 'approve' | 'reject') => Promise<void>
  toast: (toast: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void
  addClient: (client: Client) => void
  updateClient: (client: Client) => void
  removeClient: (id: string) => void
  addContract: (contract: Contract) => void
  updateContract: (id: string, patch: Partial<Contract>) => void
  receivePayment: (id: string) => void
  applyReceipt: (id: string, amount: number) => void
  addInvoice: (invoice: Invoice) => void
  setInvoices: (invoices: Invoice[]) => void
  updateInvoiceStatus: (id: string, status: Invoice['status']) => void
  updateFiling: (id: string, patch: Partial<FilingTask>) => void
  updateRisk: (id: string, status: RiskEvent['status']) => void
  setRisks: (risks: RiskEvent[]) => void
  addVoucher: (voucher: Voucher) => void
  updateVoucher: (id: string, patch: Partial<Voucher>) => void
  addAccountSet: (accountSet: AccountSet) => void
  updateAccountSet: (id: string, patch: Partial<AccountSet>) => void
  setAccountSets: (accountSets: AccountSet[]) => void
}

const roleNames: Record<RoleKey, string> = {
  tenant_admin: '白俊海',
  manager: '张敏',
  accountant: '张敏',
  tax_filer: '王磊',
  client_owner: '连保国',
  platform_admin: '陈云帆',
}

let toastId = 1

export const useAppStore = create<AppState>()(persist((set, get) => ({
  loggedIn: false,
  apiMode: false,
  apiToken: null,
  tenantId: 't1',
  userName: '',
  userPhone: '',
  tenantName: '',
  tenantTaxNo: '',
  role: 'tenant_admin',
  aiOpen: false,
  aiMessages: [
    {
      id: 'ai-welcome',
      role: 'assistant',
      content: '你好，我是财税云台 AI 助手。我可以查政策、解释风险、起草开票/凭证/申报草稿。所有写操作都会先生成待审批动作，不会直接执行。',
      citations: [{ title: '平台 AI 使用规范（2026版）', source: '系统规则库' }],
    },
  ],
  toasts: [],
  clients: [],
  contracts: [],
  receivables: [],
  invoices: [],
  filings: [],
  risks: [],
  accountSets: [],
  vouchers: [],
  login: (role, name) => set({ loggedIn: true, apiMode: false, role, userName: name || roleNames[role] }),
  setApiSession: (session) => {
    localStorage.setItem('fintax_api_token', session.accessToken)
    set({
      loggedIn: true,
      apiMode: true,
      apiToken: session.accessToken,
      tenantId: session.tenant.id,
      userName: session.user.name,
      userPhone: session.user.phone,
      tenantName: session.tenant.name,
      tenantTaxNo: session.tenant.taxNo,
      role: session.user.role,
    })
  },
  hydrate: (data) => set({
    clients: data.clients,
    contracts: data.contracts,
    receivables: data.receivables,
    invoices: data.invoices,
    filings: data.filings,
    risks: data.risks,
    accountSets: data.accountSets,
    vouchers: data.vouchers,
  }),
  logout: () => {
    void logoutApi().catch(() => undefined)
    localStorage.removeItem('fintax_api_token')
    set({ loggedIn: false, apiMode: false, apiToken: null, clients: [], contracts: [], receivables: [], invoices: [], filings: [], risks: [], accountSets: [], vouchers: [] })
  },
  setRole: (role) => set({ role, userName: roleNames[role] }),
  setAiOpen: (open) => set({ aiOpen: open }),
  addAiMessage: (message) => set((state) => ({ aiMessages: [...state.aiMessages, message] })),
  decideAiAction: async (messageId, decision) => {
    const message = get().aiMessages.find((item) => item.id === messageId)
    const action = message?.action
    if (!action) return
    if (get().apiMode && action.apiId) {
      try {
        await decideAiActionApi(action.apiId, decision)
        get().updateAiAction(messageId, decision === 'approve' ? '已批准' : '已拒绝')
        get().toast({ title: decision === 'approve' ? 'AI 动作已批准（API）' : 'AI 动作已拒绝（API）', tone: decision === 'approve' ? 'success' : 'info' })
      } catch (error) {
        get().toast({ title: 'AI 动作审批失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    get().updateAiAction(messageId, decision === 'approve' ? '已批准' : '已拒绝')
    get().toast({ title: decision === 'approve' ? 'AI 动作已批准' : 'AI 动作已拒绝', tone: decision === 'approve' ? 'success' : 'info' })
  },
  updateAiAction: (messageId, status) => set((state) => ({
    aiMessages: state.aiMessages.map((message) => message.id === messageId && message.action
      ? { ...message, action: { ...message.action, status } }
      : message),
  })),
  toast: (toast) => {
    const id = toastId++
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }))
    setTimeout(() => get().dismissToast(id), 4200)
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
  addClient: (client) => set((state) => ({ clients: [client, ...state.clients] })),
  updateClient: (client) => set((state) => ({ clients: state.clients.map((item) => item.id === client.id ? client : item) })),
  removeClient: (id) => set((state) => ({ clients: state.clients.filter((item) => item.id !== id) })),
  addContract: (contract) => set((state) => ({ contracts: [contract, ...state.contracts] })),
  updateContract: (id, patch) => set((state) => ({ contracts: state.contracts.map((contract) => contract.id === id ? { ...contract, ...patch } : contract) })),
  receivePayment: (id) => {
    const item = get().receivables.find((receivable) => receivable.id === id)
    if (item) get().applyReceipt(id, Math.max(0, item.amount - item.received))
  },
  applyReceipt: (id, amount) => set((state) => ({
    receivables: state.receivables.map((item) => {
      if (item.id !== id) return item
      const received = Math.min(item.amount, item.received + amount)
      return { ...item, received, status: received >= item.amount ? '已收款' : '部分收款' }
    }),
  })),
  addInvoice: (invoice) => set((state) => ({ invoices: [invoice, ...state.invoices] })),
  setInvoices: (invoices) => set({ invoices }),
  updateInvoiceStatus: (id, status) => set((state) => ({
    invoices: state.invoices.map((invoice) => invoice.id === id ? { ...invoice, status } : invoice),
  })),
  updateFiling: (id, patch) => set((state) => ({
    filings: state.filings.map((filing) => filing.id === id ? { ...filing, ...patch } : filing),
  })),
  updateRisk: (id, status) => set((state) => ({
    risks: state.risks.map((risk) => risk.id === id ? { ...risk, status } : risk),
  })),
  setRisks: (risks) => set({ risks }),
  addVoucher: (voucher) => set((state) => ({ vouchers: [voucher, ...state.vouchers] })),
  addAccountSet: (accountSet) => set((state) => ({ accountSets: [accountSet, ...state.accountSets] })),
  updateAccountSet: (id, patch) => set((state) => ({ accountSets: state.accountSets.map((item) => item.id === id ? { ...item, ...patch } : item) })),
  setAccountSets: (accountSets) => set({ accountSets }),
  updateVoucher: (id, patch) => set((state) => ({
    vouchers: state.vouchers.map((voucher) => voucher.id === id ? { ...voucher, ...patch } : voucher),
  })),
}), {
  name: 'fintax-session',
  partialize: (state) => ({ loggedIn: state.loggedIn, apiMode: state.apiMode, apiToken: state.apiToken, tenantId: state.tenantId, userName: state.userName, userPhone: state.userPhone, tenantName: state.tenantName, tenantTaxNo: state.tenantTaxNo, role: state.role }),
}))
