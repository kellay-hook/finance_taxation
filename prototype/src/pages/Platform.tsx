import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, BarChart3, Building2, Check, CheckCircle2, CreditCard, Crown, Download, FileText, Gauge, Landmark, ReceiptText, RefreshCw, ShieldCheck, Sparkles, Users, WalletCards } from 'lucide-react'
import { Card, CardHeader, Drawer, Input, Modal, PageHeader, ProgressBar, SearchInput, Select, StatCard, StatusBadge, Tabs, Toggle } from '../components/ui'
import { useAppStore } from '../store'
import { createPlatformTenantApi, createSubscriptionApi, getBillsApi, getPlansApi, getPlatformBillsApi, getPlatformPaymentsApi, getPlatformTenantsApi, getPlatformUsageApi, payBillApi, payPlatformBillApi, updateTenantStatusApi } from '../lib/api'
import type { Plan, PlatformBill, PlatformPayment, PlatformTenantRow, PlatformUsageRow } from '../types'
import { currency } from '../lib/format'

export function PlatformPlans() {
  const navigate = useNavigate()
  const { apiMode, toast } = useAppStore()
  const [plans, setPlans] = useState<Plan[]>([])
  const [cycle, setCycle] = useState<'month' | 'year'>('month')
  const [selected, setSelected] = useState<string | null>(null)
  const [method, setMethod] = useState('微信支付')
  const [paid, setPaid] = useState(false)
  useEffect(() => {
    getPlansApi().then(setPlans).catch((error) => toast({ title: '套餐加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }, [toast])
  const plan = plans.find((item) => item.id === selected)
  const openCheckout = (id: string) => { setSelected(id); setPaid(false) }
  const pay = async () => {
    if (!plan) return
    if (apiMode) {
      try {
        await createSubscriptionApi(plan.id, cycle)
        const bills = await getBillsApi()
        const pending = bills.find((bill) => bill.status === '待支付')
        if (pending) await payBillApi(String(pending.id), method)
        setPaid(true)
        toast({ title: '订阅已开通', description: `${plan.name} 已开通，账单与支付流水已写入后端。`, tone: 'success' })
      } catch (error) {
        toast({ title: '订阅支付失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '订阅和支付必须写入后端。', tone: 'error' })
  }
  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="平台计费" title="套餐管理" description="套餐、额度、试用、订阅、账单和支付适配器。" actions={<div className="inline-flex rounded-lg bg-slate-100 p-1"><button onClick={() => setCycle('month')} className={`rounded-md px-3 py-1.5 text-xs font-medium ${cycle === 'month' ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}>按月</button><button onClick={() => setCycle('year')} className={`rounded-md px-3 py-1.5 text-xs font-medium ${cycle === 'year' ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}>按年</button></div>} />
      <div className="grid gap-4 xl:grid-cols-3">
        {plans.map((item) => <Card key={item.id} className={`relative p-6 ${item.popular ? 'border-brand-300 shadow-float' : ''}`}>
          {item.popular && <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-500 px-3 py-1 text-[10px] font-medium text-white">最受欢迎</div>}
          <div className="flex items-center justify-between"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Crown className="h-5 w-5" /></div><StatusBadge tone={item.popular ? 'amber' : 'blue'}>{item.clientQuota} 户额度</StatusBadge></div>
          <div className="mt-4 text-lg font-semibold text-ink">{item.name}</div>
          <div className="mt-2 flex items-end gap-1"><span className="text-3xl font-semibold text-ink">{currency(cycle === 'month' ? item.price : item.annualPrice, 0)}</span><span className="pb-1 text-[10px] text-muted">/{cycle === 'month' ? '月' : '年'}</span></div>
          <div className="mt-4 space-y-2">{item.features.map((feature) => <div key={feature} className="flex items-center gap-2 text-[11px] text-muted"><Check className="h-3.5 w-3.5 text-emerald-500" /> {feature}</div>)}</div>
          <button onClick={() => openCheckout(item.id)} className={`mt-5 h-10 w-full rounded-xl text-xs font-medium ${item.popular ? 'bg-brand-500 text-white' : 'border border-line bg-white text-ink'}`}>{item.price === 0 ? '联系销售' : '立即升级'}</button>
        </Card>)}
      </div>
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="确认订阅" description={plan ? `${plan.name} · ${cycle === 'month' ? '按月' : '按年'}` : ''} footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setSelected(null)}>取消</button>{paid ? <button onClick={() => navigate('/app/platform/billing')} className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white">查看账单</button> : <button onClick={pay} className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white">确认支付</button>}</>}>
        {plan && <div className="space-y-4"><div className="rounded-xl bg-slate-50 p-4"><div className="flex justify-between text-xs"><span className="text-muted">套餐</span><span className="font-medium text-ink">{plan.name}</span></div><div className="mt-2 flex justify-between text-xs"><span className="text-muted">周期</span><span className="font-medium text-ink">{cycle === 'month' ? '按月' : '按年'}</span></div><div className="mt-2 flex justify-between text-xs"><span className="text-muted">应付</span><span className="font-semibold text-brand-600">{currency(cycle === 'month' ? plan.price : plan.annualPrice)}</span></div></div>{paid ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" /><div className="mt-2 text-sm font-semibold text-emerald-800">订阅已开通</div><div className="mt-1 text-[10px] text-emerald-700">账单和支付流水已写入后端</div></div> : <div><label className="mb-2 block text-[11px] text-muted">支付方式</label><div className="grid grid-cols-2 gap-2">{['微信支付','支付宝','对公转账'].map((item) => <button key={item} onClick={() => setMethod(item)} className={`rounded-lg border px-3 py-2 text-[11px] ${method === item ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-line text-muted'}`}>{item}</button>)}</div></div>}</div>}
      </Modal>
    </div>
  )
}

export function PlatformTenants() {
  const { apiMode, toast, role } = useAppStore()
  const canPlatform = role === 'platform_admin'
  const [rows, setRows] = useState<PlatformTenantRow[]>([])
  const [open, setOpen] = useState(false)
  const [detailTenant, setDetailTenant] = useState<PlatformTenantRow | null>(null)
  const [form, setForm] = useState({ name: '', taxNo: '', plan: '基础版', ownerName: '', ownerPhone: '', password: 'demo123456' })
  const statusLabel: Record<string, string> = { active: '正常', trial: '试用中', suspended: '已停用', churned: '已流失' }
  const refresh = () => {
    if (!apiMode || !canPlatform) return
    getPlatformTenantsApi().then(setRows).catch((error) => toast({ title: '租户加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [apiMode, canPlatform])
  const create = async () => {
    if (!form.name || !form.taxNo || !form.ownerName || !form.ownerPhone) { toast({ title: '请填写完整租户信息', tone: 'warning' }); return }
    try {
      const created = await createPlatformTenantApi(form)
      setRows((items) => [created, ...items])
      setOpen(false)
      toast({ title: '租户已创建', description: created.name, tone: 'success' })
    } catch (error) {
      toast({ title: '创建租户失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  const toggle = async (tenant: PlatformTenantRow) => {
    const suspended = tenant.status === 'suspended' || tenant.status === '已停用'
    try {
      const updated = await updateTenantStatusApi(tenant.id, suspended ? 'active' : 'suspended')
      setRows((items) => items.map((item) => item.id === tenant.id ? updated : item))
      toast({ title: suspended ? '租户已启用' : '租户已停用', description: tenant.name, tone: 'success' })
    } catch (error) {
      toast({ title: '状态更新失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  const active = rows.filter((row) => row.status === 'active' || row.status === '正常').length
  const trial = rows.filter((row) => row.status === 'trial' || row.status === '试用中').length
  const mrr = rows.reduce((sum, row) => sum + row.mrr, 0)
  return (
    <div className="animate-fade-up">
      {!canPlatform && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">平台账单、支付和租户数据仅对「平台运营」角色开放。请使用平台运营账号登录后查看。</div>}
      <PageHeader eyebrow="平台运营" title="租户管理" description="管理入驻机构、套餐、状态、用量和生命周期。" actions={<><button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><RefreshCw className="h-4 w-4 text-brand-500" /> 刷新</button><button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Building2 className="h-4 w-4" /> 新增租户</button></>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="租户总数" value={String(rows.length)} hint="全部入驻机构" icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="正常付费" value={String(active)} hint={`试用中 ${trial}`} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
        <StatCard label="试用中" value={String(trial)} hint="7 天内到期需跟进" icon={<Sparkles className="h-5 w-5" />} tone="amber" />
        <StatCard label="MRR" value={currency(mrr, 0)} hint="按月经常性收入" icon={<WalletCards className="h-5 w-5" />} tone="blue" />
      </div>
      <Card className="mt-4">
        <div className="flex items-center justify-between border-b border-line px-4 py-3"><SearchInput className="w-[260px]" placeholder="搜索机构名称、负责人或手机号" /><div className="flex gap-2"><Select className="w-[120px]"><option>全部套餐</option><option>基础版</option><option>专业版</option><option>旗舰版</option></Select><Select className="w-[120px]"><option>全部状态</option><option>正常</option><option>试用中</option><option>已停用</option></Select></div></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">机构名称</th><th className="px-3 py-3">套餐</th><th className="px-3 py-3">客户数</th><th className="px-3 py-3">成员数</th><th className="px-3 py-3">MRR</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">到期日</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((tenant) => <tr key={tenant.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{tenant.name}</td><td className="px-3 py-3"><StatusBadge tone="violet">{tenant.plan}</StatusBadge></td><td className="px-3 py-3 text-muted">{tenant.clients}</td><td className="px-3 py-3 text-muted">{tenant.staff}</td><td className="px-3 py-3 font-medium text-ink">{currency(tenant.mrr, 0)}</td><td className="px-3 py-3"><StatusBadge tone={tenant.status === 'suspended' || tenant.status === '已停用' ? 'red' : tenant.status === 'trial' || tenant.status === '试用中' ? 'amber' : 'green'}>{statusLabel[tenant.status] || tenant.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{tenant.expiresAt || '—'}</td><td className="px-3 py-3 text-muted">{tenant.owner}</td><td className="px-3 py-3"><button onClick={() => toggle(tenant)} className={`text-[10px] font-medium ${tenant.status === 'suspended' || tenant.status === '已停用' ? 'text-emerald-600' : 'text-red-500'}`}>{tenant.status === 'suspended' || tenant.status === '已停用' ? '启用' : '停用'}</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => setDetailTenant(tenant)} className="text-[10px] text-brand-600">管理</button></td></tr>)}</tbody></table></div>
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="新增租户" description="创建机构并生成租户管理员账号。" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={create}>创建租户</button></>}>
        <div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">机构名称</label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="请输入机构名称" /></div><div><label className="mb-1 block text-[11px] text-muted">统一社会信用代码</label><Input value={form.taxNo} onChange={(event) => setForm({ ...form, taxNo: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">套餐</label><Select value={form.plan} onChange={(event) => setForm({ ...form, plan: event.target.value })}><option>基础版</option><option>专业版</option><option>旗舰版</option><option>企业版</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">管理员姓名</label><Input value={form.ownerName} onChange={(event) => setForm({ ...form, ownerName: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">管理员手机号</label><Input value={form.ownerPhone} onChange={(event) => setForm({ ...form, ownerPhone: event.target.value })} /></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">初始密码</label><Input value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></div></div>
      </Modal>
      <Modal open={Boolean(detailTenant)} onClose={() => setDetailTenant(null)} title="租户详情" description={detailTenant?.name || ''} footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setDetailTenant(null)}>关闭</button>{detailTenant && <button onClick={() => { toggle(detailTenant); setDetailTenant(null) }} className={`h-9 rounded-lg px-4 text-xs font-medium text-white ${detailTenant.status === '已停用' || detailTenant.status === 'suspended' ? 'bg-emerald-600' : 'bg-red-500'}`}>{detailTenant.status === '已停用' || detailTenant.status === 'suspended' ? '启用租户' : '停用租户'}</button>}</>}>
        {detailTenant && <div className="grid gap-4 sm:grid-cols-2">{[['租户名称', detailTenant.name], ['套餐', detailTenant.plan], ['客户数', String(detailTenant.clients)], ['成员数', String(detailTenant.staff)], ['MRR', currency(detailTenant.mrr, 0)], ['状态', detailTenant.status], ['到期日', detailTenant.expiresAt || '—'], ['负责人', detailTenant.owner]].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] text-muted">{label}</div><div className="mt-1 text-xs font-medium text-ink">{value}</div></div>)}<div className="sm:col-span-2 rounded-xl border border-brand-100 bg-brand-50/60 p-4 text-[10px] leading-5 text-brand-800">租户级数据、账单和用量按 tenant_id 隔离。停用后该租户成员将无法登录，但历史业务数据保留。</div></div>}
      </Modal>
    </div>
  )
}

export function PlatformBilling() {
  const navigate = useNavigate()
  const { apiMode, toast, role } = useAppStore()
  const canPlatform = role === 'platform_admin'
  const [rows, setRows] = useState<PlatformBill[]>([])
  const refresh = () => {
    if (!apiMode || !canPlatform) return
    getPlatformBillsApi().then(setRows).catch((error) => toast({ title: '账单加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [apiMode, canPlatform])
  const pay = async (bill: PlatformBill) => {
    if (apiMode) {
      try {
        const payment = await payPlatformBillApi(bill.id, bill.channel || '微信支付')
        setRows((items) => items.map((item) => item.id === bill.id ? { ...item, status: '已支付' } : item))
        toast({ title: '账单已支付', description: `${payment.tenantName} · ${currency(payment.amount)}`, tone: 'success' })
      } catch (error) {
        toast({ title: '支付失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '账单支付必须写入后端。', tone: 'error' })
  }
  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  const paid = rows.filter((row) => row.status === '已支付').reduce((sum, row) => sum + row.amount, 0)
  const overdue = rows.filter((row) => row.status === '已逾期').reduce((sum, row) => sum + row.amount, 0)
  const pending = rows.filter((row) => row.status === '待支付').reduce((sum, row) => sum + row.amount, 0)
  return <div className="animate-fade-up">{!canPlatform && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">平台账单、支付和租户数据仅对「平台运营」角色开放。请使用平台运营账号登录后查看。</div>}<PageHeader eyebrow="平台计费" title="订阅账单" description="按租户查看账单、支付状态、发票和催收。" actions={<><button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><RefreshCw className="h-4 w-4 text-brand-500" /> 刷新</button><button onClick={() => navigate('/app/platform/plans')} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><CreditCard className="h-4 w-4" /> 套餐管理</button></>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="账单总额" value={currency(total, 0)} hint={`${rows.length} 张账单`} icon={<ReceiptText className="h-5 w-5" />} /><StatCard label="已支付" value={currency(paid, 0)} hint="支付成功" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="待支付" value={currency(pending, 0)} hint="需跟进" icon={<CreditCard className="h-5 w-5" />} tone="amber" /><StatCard label="逾期" value={currency(overdue, 0)} hint="需催收" icon={<RefreshCw className="h-5 w-5" />} tone="red" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">账单号</th><th className="px-3 py-3">租户</th><th className="px-3 py-3">账期</th><th className="px-3 py-3">金额</th><th className="px-3 py-3">支付渠道</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">到期日</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((bill) => <tr key={bill.id} className="table-row-hover"><td className="px-4 py-3 font-mono text-[10px] text-brand-600">{bill.no}</td><td className="px-3 py-3 font-medium text-ink">{bill.tenantName}</td><td className="px-3 py-3 text-muted">{bill.period}</td><td className="px-3 py-3 font-medium text-ink">{currency(bill.amount)}</td><td className="px-3 py-3 text-muted">{bill.channel}</td><td className="px-3 py-3"><StatusBadge>{bill.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{bill.dueDate}</td><td className="px-3 py-3">{bill.status === '待支付' ? <button onClick={() => pay(bill)} className="rounded-md bg-brand-50 px-2 py-1 text-[10px] font-medium text-brand-700">去支付</button> : <span className="text-[10px] text-muted">已处理</span>}</td></tr>)}</tbody></table></div></Card></div>
}

export function PlatformPayments() {
  const { apiMode, toast, role } = useAppStore()
  const canPlatform = role === 'platform_admin'
  const [rows, setRows] = useState<PlatformPayment[]>([])
  const refresh = () => {
    if (!apiMode || !canPlatform) return
    getPlatformPaymentsApi().then(setRows).catch((error) => toast({ title: '支付流水加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [apiMode, canPlatform])
  const total = rows.filter((row) => row.status === '成功').reduce((sum, row) => sum + row.amount, 0)
  const refunds = rows.filter((row) => row.status === '退款').reduce((sum, row) => sum + row.amount, 0)
  return <div className="animate-fade-up">{!canPlatform && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">平台账单、支付和租户数据仅对「平台运营」角色开放。请使用平台运营账号登录后查看。</div>}<PageHeader eyebrow="平台计费" title="支付对账" description="微信、支付宝、对公转账的支付流水与账单核销。" actions={<button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><RefreshCw className="h-4 w-4 text-brand-500" /> 刷新流水</button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="成功收款" value={currency(total, 0)} hint={`${rows.length} 笔流水`} icon={<WalletCards className="h-5 w-5" />} tone="green" /><StatCard label="退款" value={currency(refunds, 0)} hint="需核对" icon={<Landmark className="h-5 w-5" />} tone="red" /><StatCard label="渠道" value="微信 / 支付宝 / 转账" hint="支付适配器" icon={<CreditCard className="h-5 w-5" />} tone="blue" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">支付流水号</th><th className="px-3 py-3">租户</th><th className="px-3 py-3">金额</th><th className="px-3 py-3">渠道</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">支付时间</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-mono text-[10px] text-muted">{row.providerRef}</td><td className="px-3 py-3 font-medium text-ink">{row.tenantName}</td><td className="px-3 py-3 text-ink">{currency(row.amount)}</td><td className="px-3 py-3 text-muted">{row.channel}</td><td className="px-3 py-3"><StatusBadge>{row.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{row.paidAt.slice(0, 16).replace('T', ' ')}</td></tr>)}</tbody></table></div></Card></div>
}

export function PlatformUsage() {
  const { apiMode, toast, role } = useAppStore()
  const canPlatform = role === 'platform_admin'
  const [rows, setRows] = useState<PlatformUsageRow[]>([])
  useEffect(() => {
    if (!apiMode || !canPlatform) return
    getPlatformUsageApi().then(setRows).catch((error) => toast({ title: '用量加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }, [apiMode])
  const totalClients = rows.reduce((sum, row) => sum + row.clients, 0)
  const totalStaff = rows.reduce((sum, row) => sum + row.staff, 0)
  const overQuota = rows.filter((row) => row.clients > row.clientQuota || row.staff > row.staffQuota).length
  return <div className="animate-fade-up">{!canPlatform && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">平台账单、支付和租户数据仅对「平台运营」角色开放。请使用平台运营账号登录后查看。</div>}<PageHeader eyebrow="平台计费" title="用量计量" description="按租户统计客户数、成员数、套餐额度与超额情况。" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="客户总数" value={String(totalClients)} hint="全网租户" icon={<Users className="h-5 w-5" />} /><StatCard label="成员总数" value={String(totalStaff)} hint="不含企业主" icon={<BarChart3 className="h-5 w-5" />} tone="blue" /><StatCard label="租户数" value={String(rows.length)} hint="含试用/停用" icon={<Building2 className="h-5 w-5" />} tone="green" /><StatCard label="超额租户" value={String(overQuota)} hint="需触发增购" icon={<Gauge className="h-5 w-5" />} tone="amber" /></div><Card className="mt-4"><CardHeader title="租户用量" description="客户数 / 成员数 / 套餐额度" /><div className="space-y-4 p-5">{rows.map((row) => <div key={row.tenantId}><div className="mb-1.5 flex items-center justify-between text-[11px]"><span className="font-medium text-ink">{row.tenantName}</span><span className="text-muted">{row.plan} · {row.clients}/{row.clientQuota} 户 · {row.staff}/{row.staffQuota} 人</span></div><ProgressBar value={Math.min(100, row.clientQuota ? row.clients / row.clientQuota * 100 : 0)} tone={row.clients > row.clientQuota ? 'red' : 'brand'} /></div>)}</div></Card></div>
}
