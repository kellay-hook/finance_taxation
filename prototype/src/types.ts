export type TaxpayerType = '一般纳税人' | '小规模纳税人'
export type ClientStatus = '服务中' | '流失预警' | '已流失'
export type ClientLevel = 'A' | 'B' | 'C' | 'D'
export type RoleKey = 'tenant_admin' | 'manager' | 'accountant' | 'tax_filer' | 'client_owner' | 'platform_admin'

export interface Client {
  id: string
  name: string
  taxNo: string
  taxpayerType: TaxpayerType
  industry: string
  region: string
  advisor: string
  level: ClientLevel
  status: ClientStatus
  contact: string
  phone: string
  tags: string[]
  completeness: number
  contractCount: number
  monthlyFee: number
  outstanding: number
  credentialCount: number
  lastLogin: string
  createdAt: string
}

export interface Credential {
  id: string
  clientId: string
  bizType: '通用账户' | '申报业务' | '记账业务' | '个税申报' | '工商年报'
  loginMode: '企业登录' | '代理登录' | '申报密码登录' | '普通登录'
  identity: string
  account: string
  passwordMasked: string
  status: '启用' | '停用'
  lastUsed: string
}

export interface Contract {
  id: string
  no: string
  clientId: string
  clientName: string
  service: string
  amount: number
  received: number
  status: '待提交' | '审核中' | '审核不通过' | '执行中' | '已过期' | '已终止'
  startDate: string
  endDate: string
  owner: string
  renewDays: number
}

export interface Receivable {
  id: string
  clientId: string
  clientName: string
  period: string
  item: string
  amount: number
  received: number
  status: '待收款' | '部分收款' | '已收款' | '已逾期' | '已核销'
  dueDate: string
  owner: string
}

export interface Invoice {
  id: string
  no: string
  clientId: string
  clientName: string
  direction: '销项' | '进项'
  type: '数电专票' | '数电普票' | '增值税专票' | '增值税普票'
  amount: number
  tax: number
  status: '草稿' | '待审批' | '已开具' | '已认证' | '已勾选' | '已红冲' | '已作废' | '异常'
  date: string
  owner: string
}

export interface AccountSet {
  id: string
  clientId: string
  clientName: string
  standard: '小企业会计准则'
  period: string
  status: '未开始' | '进行中' | '已结账'
  voucherCount: number
  accountant: string
  lastClose: string
}

export interface VoucherLine {
  account: string
  summary: string
  debit: number
  credit: number
  auxType?: string
  auxName?: string
}

export interface Voucher {
  id: string
  no: string
  date: string
  summary: string
  lines: VoucherLine[]
  status: '草稿' | '待审核' | '已审核' | '已过账' | '已红冲'
  amount: number
  creator: string
  reviewer?: string
}

export interface FilingTask {
  id: string
  clientId: string
  clientName: string
  period: string
  taxTypes: string[]
  status: '未申报' | '待确认' | '申报中' | '已申报' | '申报失败' | '已扣款'
  dueDate: string
  assignee: string
  amount: number
  progress: number
  receiptNo?: string
}

export interface RiskEvent {
  id: string
  clientId: string
  clientName: string
  type: string
  level: '高' | '中' | '低'
  status: '待处理' | '处理中' | '已关闭' | '已忽略'
  description: string
  createdAt: string
  owner: string
}

export interface ArchiveDoc {
  id: string
  clientId: string
  clientName: string
  category: '证照' | '账务' | '税务' | '发票' | '合同' | '人事' | '银行'
  name: string
  size: string
  uploadedAt: string
  expiry?: string
  uploader: string
  currentVersion?: number
}

export interface Plan {
  id: string
  name: string
  price: number
  annualPrice: number
  clientQuota: number
  staffQuota: number
  features: string[]
  popular?: boolean
}

export interface PlatformTenant {
  id: string
  name: string
  plan: string
  clients: number
  staff: number
  status: '试用中' | '正常' | '欠费' | '已停用'
  mrr: number
  expiresAt: string
  owner: string
}

export interface Bill {
  id: string
  no: string
  tenantName: string
  period: string
  amount: number
  status: '待支付' | '已支付' | '已退款' | '已逾期'
  channel: '微信支付' | '支付宝' | '对公转账'
  dueDate: string
}

export interface Member {
  id: string
  name: string
  phone: string
  department: string
  title?: string
  role: string
  status: string
  clients: number
}

export interface ContentItem {
  id: string
  type: '政策' | '视频' | '直播' | '公告'
  title: string
  source: string
  date: string
  views: string
  tag: string
}

export interface TaskItem {
  id: string
  title: string
  clientName: string
  type: '开票' | '记账' | '报税' | '收费' | '合同' | '风控'
  priority: '高' | '中' | '低'
  due: string
  status: '待办' | '进行中' | '已完成'
  owner: string
}

export interface AiCitation {
  title: string
  source: string
  snippet?: string
  url?: string
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  citations?: AiCitation[]
  meta?: {
    providerLabel: string
    model: string
    mode: string
    fallback: boolean
    error?: string | null
  }
  action?: {
    title: string
    detail: string
    risk: '低' | '中' | '高'
    status: '待审批' | '已批准' | '已拒绝'
    apiId?: string
  }
}


export interface FixedAsset {
  id: string
  clientId: string
  clientName: string
  category: string
  name: string
  originalValue: number
  salvageRate: number
  usefulMonths: number
  startDate: string
  accumulatedDep: number
  status: string
  monthlyDep: number
}

export interface PayrollItem {
  name: string
  department: string
  gross: number
  social: number
  housingFund: number
  tax: number
  net: number
}

export interface PayrollRun {
  id: string
  clientId: string
  clientName: string
  period: string
  status: string
  grossTotal: number
  socialTotal: number
  taxTotal: number
  netTotal: number
  items: PayrollItem[]
}


export interface PlatformTenantRow {
  id: string
  name: string
  plan: string
  clients: number
  staff: number
  status: string
  mrr: number
  expiresAt?: string | null
  owner: string
}

export interface PlatformUsageRow {
  tenantId: string
  tenantName: string
  plan: string
  clients: number
  staff: number
  clientQuota: number
  staffQuota: number
}


export interface ClientContact {
  id: string
  clientId: string
  name: string
  phone: string
  title: string
  email: string
  isDefault: boolean
}

export interface Shareholder {
  id: string
  clientId: string
  name: string
  shareholderType: string
  idType: string
  idNoMasked: string
  contribution: number
  shareRatio: number
  isBeneficiary: boolean
}


export interface Lead {
  id: string
  name: string
  contact: string
  phone: string
  source: string
  stage: string
  expectedFee: number
  owner: string
  nextFollowUp?: string | null
  note: string
  createdAt: string
}

export interface FollowUp {
  id: string
  leadId?: string | null
  targetName: string
  method: string
  content: string
  owner: string
  createdAt: string
}


export interface ArchiveVersion {
  id: string
  documentId: string
  version: number
  sizeBytes: number
  uploader: string
  note: string
  createdAt: string
}


export interface PlatformBill {
  id: string
  no: string
  tenantId: string
  tenantName: string
  period: string
  amount: number
  status: string
  channel: string
  dueDate: string
}

export interface PlatformPayment {
  id: string
  billId: string
  tenantId: string
  tenantName: string
  channel: string
  providerRef: string
  amount: number
  status: string
  paidAt: string
}
