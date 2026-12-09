import type { LucideIcon } from 'lucide-react'
import {
  Archive, BarChart3, BookOpen, Boxes, Building2, CalendarCheck, ClipboardCheck,
  Coins, CreditCard, FileArchive, FileCheck2, FileSpreadsheet, FileText, Gauge,
  Landmark, LayoutDashboard, LifeBuoy, ListChecks, MessageSquareText, ReceiptText,
  Settings2, ShieldCheck, Smartphone, Sparkles, Users, WalletCards, Workflow,
} from 'lucide-react'

export interface NavItem { label: string; path: string; icon: LucideIcon; badge?: string }
export interface NavSection { title?: string; items: NavItem[] }

export const topNav = [
  { label: '门户', path: '/app/dashboard', module: 'dashboard' },
  { label: '客户', path: '/app/clients', module: 'clients' },
  { label: '发票', path: '/app/invoices/issue', module: 'invoices' },
  { label: '记账', path: '/app/bookkeeping', module: 'bookkeeping' },
  { label: '报税', path: '/app/tax/overview', module: 'tax' },
  { label: '云档案', path: '/app/archive', module: 'archive' },
  { label: '云风控', path: '/app/risk', module: 'risk' },
  { label: '合同', path: '/app/contracts', module: 'contracts' },
]

export const moreNav = [
  { label: '平台计费', path: '/app/platform/plans', icon: CreditCard },
  { label: '组织与账号', path: '/app/org/members', icon: Building2 },
  { label: '内容中心', path: '/app/content', icon: MessageSquareText },
  { label: '系统设置', path: '/app/settings', icon: Settings2 },
  { label: '移动端预览', path: '/app/mobile', icon: Smartphone },
]

export const moduleNav: Record<string, NavSection[]> = {
  dashboard: [
    { title: '工作台', items: [
      { label: '经营总览', path: '/app/dashboard', icon: LayoutDashboard },
      { label: '待办中心', path: '/app/dashboard/tasks', icon: ListChecks, badge: '6' },
      { label: '经营分析', path: '/app/dashboard/analytics', icon: BarChart3 },
      { label: '内容中心', path: '/app/content', icon: MessageSquareText },
    ] },
    { title: '智能助手', items: [
      { label: 'AI 工作台', path: '/app/ai', icon: Sparkles },
      { label: '客服工单', path: '/app/support', icon: LifeBuoy },
    ] },
  ],
  clients: [
    { title: '客户管理', items: [
      { label: '我的客户', path: '/app/clients', icon: Users, badge: '54' },
      { label: '回收站', path: '/app/clients/recycle', icon: Archive },
      { label: '流失审核', path: '/app/clients/churn-review', icon: ShieldCheck, badge: '2' },
      { label: '客户设置', path: '/app/clients/settings', icon: Settings2 },
    ] },
    { title: '商务管理', items: [
      { label: '外勤派工', path: '/app/crm/field-work', icon: Workflow },
      { label: '客户跟进', path: '/app/crm/follow-ups', icon: MessageSquareText },
      { label: '待开发客户', path: '/app/crm/leads', icon: Building2 },
      { label: '理票登记', path: '/app/crm/doc-intake', icon: FileSpreadsheet },
    ] },
  ],
  invoices: [
    { title: '发票', items: [
      { label: '发票开具', path: '/app/invoices/issue', icon: ReceiptText },
      { label: '进项勾选', path: '/app/invoices/input', icon: ClipboardCheck, badge: '3' },
      { label: '发票管理', path: '/app/invoices/manage', icon: FileCheck2 },
      { label: '开票设置', path: '/app/invoices/settings', icon: Settings2 },
    ] },
  ],
  bookkeeping: [
    { title: '记账', items: [
      { label: '记账概览', path: '/app/bookkeeping', icon: BookOpen },
      { label: '凭证管理', path: '/app/bookkeeping/vouchers', icon: FileText },
      { label: '财务报表', path: '/app/bookkeeping/reports', icon: BarChart3 },
      { label: '固定资产', path: '/app/bookkeeping/assets', icon: Boxes },
      { label: '工资社保', path: '/app/bookkeeping/payroll', icon: Coins },
      { label: '库存成本', path: '/app/bookkeeping/inventory', icon: Boxes },
      { label: '银行流水', path: '/app/bookkeeping/bank', icon: Building2 },
      { label: '旧账迁移', path: '/app/bookkeeping/migration', icon: FileSpreadsheet },
      { label: '记账设置', path: '/app/bookkeeping/settings', icon: Settings2 },
    ] },
  ],
  tax: [
    { title: '申报', items: [
      { label: '报税总览', path: '/app/tax/overview', icon: CalendarCheck, badge: '10天' },
      { label: '企业汇算清缴', path: '/app/tax/annual', icon: FileCheck2 },
      { label: '个税极速申报', path: '/app/tax/iit', icon: Users },
      { label: '批量申报', path: '/app/tax/batch', icon: ListChecks },
      { label: '社保费申报', path: '/app/tax/social', icon: Landmark },
      { label: '单税种批量', path: '/app/tax/single', icon: FileSpreadsheet },
      { label: '报税进度', path: '/app/tax/progress', icon: Gauge },
      { label: '工商年报', path: '/app/tax/business-report', icon: FileText },
      { label: '报税档案', path: '/app/tax/archive', icon: FileArchive },
      { label: '漏报税检查', path: '/app/tax/missed', icon: ShieldCheck, badge: '新' },
      { label: '高频跳转', path: '/app/tax/quick-links', icon: Workflow },
    ] },
  ],
  archive: [
    { title: '云档案', items: [
      { label: '企业档案库', path: '/app/archive', icon: FileArchive },
      { label: '到期提醒', path: '/app/archive/expiring', icon: CalendarCheck },
      { label: '归档设置', path: '/app/archive/settings', icon: Settings2 },
    ] },
  ],
  risk: [
    { title: '云风控', items: [
      { label: '风险总览', path: '/app/risk', icon: ShieldCheck, badge: '6' },
      { label: '风险事件', path: '/app/risk/events', icon: ListChecks },
      { label: '规则配置', path: '/app/risk/rules', icon: Settings2 },
    ] },
  ],
  contracts: [
    { title: '合同管理', items: [
      { label: '合同列表', path: '/app/contracts', icon: FileText },
      { label: '合同审核', path: '/app/contracts/review', icon: ClipboardCheck, badge: '1' },
      { label: '合同派工', path: '/app/contracts/dispatch', icon: Workflow },
      { label: '续签管理', path: '/app/contracts/renewals', icon: CalendarCheck },
    ] },
    { title: '收费管理', items: [
      { label: '收费列表', path: '/app/fees', icon: WalletCards },
      { label: '收费审核', path: '/app/fees/review', icon: ClipboardCheck },
      { label: '收费进度', path: '/app/fees/progress', icon: BarChart3 },
      { label: '合同设置', path: '/app/contracts/settings', icon: Settings2 },
      { label: '收费设置', path: '/app/fees/settings', icon: Settings2 },
    ] },
  ],
  platform: [
    { title: '平台运营', items: [
      { label: '套餐管理', path: '/app/platform/plans', icon: CreditCard },
      { label: '租户管理', path: '/app/platform/tenants', icon: Building2 },
      { label: '订阅账单', path: '/app/platform/billing', icon: ReceiptText },
      { label: '支付对账', path: '/app/platform/payments', icon: WalletCards },
      { label: '用量计量', path: '/app/platform/usage', icon: Gauge },
    ] },
  ],
  org: [
    { title: '账户与安全', items: [
      { label: '我的信息', path: '/app/org/members', icon: Users },
      { label: '修改手机号', path: '/app/org/security', icon: Smartphone },
      { label: '修改密码', path: '/app/org/security', icon: ShieldCheck },
    ] },
    { title: '代理机构管理', items: [
      { label: '成员与部门', path: '/app/org/members', icon: Building2 },
      { label: '角色权限', path: '/app/org/roles', icon: ShieldCheck },
      { label: '移动端开通', path: '/app/org/mobile', icon: Smartphone },
    ] },
  ],
  content: [
    { title: '内容中心', items: [
      { label: '财税资讯', path: '/app/content', icon: MessageSquareText },
      { label: '视频课程', path: '/app/content/videos', icon: BookOpen },
      { label: '直播回放', path: '/app/content/live', icon: CalendarCheck },
      { label: '客服工单', path: '/app/support', icon: LifeBuoy },
    ] },
  ],
  settings: [
    { title: '系统设置', items: [
      { label: '基础设置', path: '/app/settings', icon: Settings2 },
      { label: '税种参数', path: '/app/settings/tax', icon: Landmark },
      { label: '通知模板', path: '/app/settings/notifications', icon: MessageSquareText },
      { label: '集成管理', path: '/app/settings/integrations', icon: Workflow },
      { label: '审计日志', path: '/app/settings/audit', icon: ShieldCheck },
    ] },
  ],
}

export const activeModule = (pathname: string): string => {
  if (pathname.startsWith('/app/clients') || pathname.startsWith('/app/crm')) return 'clients'
  if (pathname.startsWith('/app/invoices')) return 'invoices'
  if (pathname.startsWith('/app/bookkeeping')) return 'bookkeeping'
  if (pathname.startsWith('/app/tax')) return 'tax'
  if (pathname.startsWith('/app/archive')) return 'archive'
  if (pathname.startsWith('/app/risk')) return 'risk'
  if (pathname.startsWith('/app/contracts') || pathname.startsWith('/app/fees')) return 'contracts'
  if (pathname.startsWith('/app/platform')) return 'platform'
  if (pathname.startsWith('/app/org')) return 'org'
  if (pathname.startsWith('/app/content') || pathname.startsWith('/app/support')) return 'content'
  if (pathname.startsWith('/app/settings')) return 'settings'
  return 'dashboard'
}

export const moduleLabel: Record<string, string> = {
  dashboard: '门户', clients: '客户', invoices: '发票', bookkeeping: '记账', tax: '报税',
  archive: '云档案', risk: '云风控', contracts: '合同与收费', platform: '平台运营',
  org: '组织与账号', content: '内容中心', settings: '系统设置',
}
