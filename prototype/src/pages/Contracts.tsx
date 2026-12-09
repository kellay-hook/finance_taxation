import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, BarChart3, CalendarClock, CheckCircle2, ChevronRight, ClipboardCheck, FilePlus2, FileText, Filter, MoreHorizontal, Plus, RefreshCw, Search, Send, Settings2, WalletCards } from 'lucide-react'
import { Card, CardHeader, EmptyState, Input, Modal, PageHeader, ProgressBar, SearchInput, Select, StatCard, StatusBadge, Tabs, Textarea, Toggle } from '../components/ui'
import { activateContractApi, createContractApi, createWorkOrderApi, getContractApi, getReceivablesApi, getSettingApi, getWorkOrdersApi, putSettingApi, recordReceiptApi, refundReceivableApi, rejectContractApi, renewContractApi, updateWorkOrderApi, writeOffReceivableApi } from '../lib/api'
import { useAppStore } from '../store'
import { currency } from '../lib/format'
import type { Contract, Receivable } from '../types'
import type { WorkOrderApi } from '../lib/api'

export function Contracts() {
  const navigate = useNavigate()
  const { contracts, clients, addContract, updateContract, apiMode, toast } = useAppStore()
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ clientId: 'c1', service: '代理记账 + 汇算清缴', amount: '36000', startDate: '2027-01-01', endDate: '2027-12-31' })
  const filtered = useMemo(() => contracts.filter((contract) => {
    const matchTab = tab === 'all' || (tab === 'pending' && contract.status === '审核中') || (tab === 'expired' && contract.status === '已过期') || (tab === 'active' && contract.status === '执行中')
    return matchTab && (!query || contract.clientName.includes(query) || contract.no.includes(query))
  }), [contracts, tab, query])
  const total = contracts.reduce((sum, contract) => sum + contract.amount, 0)
  const received = contracts.reduce((sum, contract) => sum + contract.received, 0)
  useEffect(() => {
    if (clients.length > 0 && !clients.some((client) => client.id === form.clientId)) {
      setForm((current) => ({ ...current, clientId: clients[0].id }))
    }
  }, [clients, form.clientId])

  const activate = async (contract: Contract) => {
    if (apiMode) {
      try {
        const updated = await activateContractApi(contract.id)
        updateContract(contract.id, updated)
        toast({ title: '合同已审核通过（API）', description: `${contract.no} 已进入执行中，并生成应收计划。`, tone: 'success' })
      } catch (error) {
        toast({ title: '合同审核失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    updateContract(contract.id, { status: '执行中' })
    toast({ title: '合同已审核通过', description: contract.no, tone: 'success' })
  }

  const submit = async () => {
    if (apiMode) {
      try {
        const created = await createContractApi({ clientId: form.clientId, service: form.service, amount: Number(form.amount), startDate: form.startDate, endDate: form.endDate, owner: '张敏' })
        addContract(created)
        setOpen(false)
        toast({ title: '合同草稿已创建（API）', description: `${created.no} · ${created.clientName}`, tone: 'success' })
      } catch (error) {
        toast({ title: '创建合同失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '合同必须写入后端数据库后才能继续。', tone: 'error' })
  }

  return <div className="animate-fade-up">
    <PageHeader eyebrow="合同管理" title="合同列表" description="从合同起草、审核、派工到续签与收费，形成代账服务闭环。" actions={<><button onClick={() => navigate('/app/contracts/renewals')} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink hover:border-brand-300"><RefreshCw className="h-4 w-4 text-brand-500" /> 续签提醒</button><button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white hover:bg-brand-600"><Plus className="h-4 w-4" /> 新增合同</button></>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="合同总额" value={currency(total, 0)} hint={`${contracts.length} 份合同`} icon={<FileText className="h-5 w-5" />} />
      <StatCard label="已收金额" value={currency(received, 0)} hint={`回款率 ${((received / total) * 100).toFixed(1)}%`} icon={<WalletCards className="h-5 w-5" />} tone="green" />
      <StatCard label="待审核" value={String(contracts.filter((contract) => contract.status === '审核中').length)} hint="合同审核队列" icon={<ClipboardCheck className="h-5 w-5" />} tone="amber" />
      <StatCard label="30 天内到期" value={String(contracts.filter((contract) => contract.renewDays <= 30).length)} hint="进入续签池" icon={<CalendarClock className="h-5 w-5" />} tone="red" />
    </div>
    <Card className="mt-4">
      <div className="flex flex-col gap-3 border-b border-line px-4 pt-2 lg:flex-row lg:items-center lg:justify-between">
        <Tabs items={[{ key: 'all', label: '全部合同', badge: String(contracts.length) }, { key: 'active', label: '执行中' }, { key: 'pending', label: '待审核', badge: String(contracts.filter((contract) => contract.status === '审核中').length) }, { key: 'expired', label: '已过期' }]} value={tab} onChange={setTab} className="border-b-0" />
        <div className="flex flex-wrap items-center gap-2 pb-2"><SearchInput className="w-[230px]" value={query} onChange={setQuery} /><Select className="w-[120px]"><option>合同状态</option><option>执行中</option><option>待审核</option></Select><button onClick={() => { setQuery(''); setTab('all') }} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted hover:border-brand-300"><Filter className="h-3.5 w-3.5" /> 筛选</button></div>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[1040px] text-left text-xs"><thead className="bg-slate-50/80 text-[10px] font-medium text-muted"><tr><th className="px-4 py-3">合同编号</th><th className="px-3 py-3">客户名称</th><th className="px-3 py-3">服务内容</th><th className="px-3 py-3">合同金额</th><th className="px-3 py-3">已收</th><th className="px-3 py-3">未收</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">到期日</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{filtered.map((contract) => <tr key={contract.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-brand-600">{contract.no}</td><td className="px-3 py-3 font-medium text-ink">{contract.clientName}</td><td className="max-w-[220px] truncate px-3 py-3 text-muted">{contract.service}</td><td className="px-3 py-3 font-medium text-ink">{currency(contract.amount)}</td><td className="px-3 py-3 text-emerald-600">{currency(contract.received)}</td><td className="px-3 py-3 text-muted">{currency(contract.amount - contract.received)}</td><td className="px-3 py-3"><StatusBadge>{contract.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{contract.endDate}</td><td className="px-3 py-3 text-muted">{contract.owner}</td><td className="px-3 py-3">{contract.status === '审核中' ? <button className="rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-700" onClick={() => activate(contract)}>审核通过</button> : <><button className="text-[10px] font-medium text-brand-600" onClick={() => navigate('/app/fees')}>收费</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => navigate(`/app/contracts/${contract.id}`)} className="text-[10px] text-muted">详情</button></>}</td></tr>)}</tbody></table></div>
      {filtered.length === 0 && <EmptyState icon={<Search className="h-5 w-5" />} title="暂无合同" description="调整筛选条件或新增合同。" />}
    </Card>
    <Modal open={open} onClose={() => setOpen(false)} title="新增合同" description="创建合同草稿后进入审核，审核通过自动生成收费计划。" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={submit}>提交审核</button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="mb-1 block text-[11px] font-medium text-muted">客户 *</label><Select value={form.clientId} onChange={(event) => setForm({ ...form, clientId: event.target.value })}>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</Select></div>
        <div className="sm:col-span-2"><label className="mb-1 block text-[11px] font-medium text-muted">服务内容 *</label><Input value={form.service} onChange={(event) => setForm({ ...form, service: event.target.value })} /></div>
        <div><label className="mb-1 block text-[11px] font-medium text-muted">合同金额（元）*</label><Input value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></div>
        <div><label className="mb-1 block text-[11px] font-medium text-muted">收费周期</label><Select><option>按年</option><option>按季</option><option>按月</option></Select></div>
        <div><label className="mb-1 block text-[11px] font-medium text-muted">开始日期</label><Input type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></div>
        <div><label className="mb-1 block text-[11px] font-medium text-muted">结束日期</label><Input type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} /></div>
        <div className="sm:col-span-2"><label className="mb-1 block text-[11px] font-medium text-muted">服务范围与特殊约定</label><Textarea placeholder="如：包含汇算清缴、开票服务、每月 20 日前完成记账…" /></div>
        <div className="sm:col-span-2 rounded-xl border border-brand-100 bg-brand-50/50 p-3 text-[11px] leading-5 text-brand-800"><CheckCircle2 className="mr-1 inline h-3.5 w-3.5" /> 提交后将进入合同审核；审核通过后自动生成应收计划和续签提醒。</div>
      </div>
    </Modal>
  </div>
}

export function Fees() {
  const navigate = useNavigate()
  const { receivables, contracts, receivePayment, applyReceipt, apiMode, toast } = useAppStore()
  const [tab, setTab] = useState('all')
  const total = receivables.reduce((sum, item) => sum + item.amount, 0)
  const received = receivables.reduce((sum, item) => sum + item.received, 0)
  const overdue = receivables.filter((item) => item.status === '已逾期').reduce((sum, item) => sum + item.amount - item.received, 0)
  const filtered = receivables.filter((item) => tab === 'all' || (tab === 'overdue' && item.status === '已逾期') || (tab === 'pending' && item.status !== '已收款'))
  const pay = async (id: string, name: string) => {
    const item = receivables.find((receivable) => receivable.id === id)
    const remaining = item ? Math.max(0, item.amount - item.received) : 0
    if (apiMode) {
      try {
        await recordReceiptApi(id, remaining)
        applyReceipt(id, remaining)
        toast({ title: '收款已登记（API）', description: `${name} 已核销 ¥${remaining.toLocaleString('zh-CN')}。`, tone: 'success' })
      } catch (error) {
        toast({ title: '登记收款失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    receivePayment(id)
    toast({ title: '收款已登记', description: `${name} 的应收已核销。`, tone: 'success' })
  }
  return <div className="animate-fade-up">
    <PageHeader eyebrow="收费管理" title="收费列表" description="按期管理应收、回款、欠费与催收，联动合同和客户 360。" actions={<><button onClick={() => toast({ title: '催收提醒已生成', description: `已为 ${receivables.filter((item) => item.status === '已逾期').length} 户逾期客户生成提醒`, tone: 'success' })} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Send className="h-4 w-4 text-brand-500" /> 批量催收</button><button onClick={() => navigate('/app/contracts')} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Plus className="h-4 w-4" /> 新增应收</button></>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="本期应收" value={currency(total, 0)} hint={`${receivables.length} 笔应收`} icon={<WalletCards className="h-5 w-5" />} /><StatCard label="已收金额" value={currency(received, 0)} hint={`回款率 ${((received / total) * 100).toFixed(1)}%`} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="逾期未收" value={currency(overdue, 0)} hint={`${receivables.filter((item) => item.status === '已逾期').length} 笔逾期`} icon={<CalendarClock className="h-5 w-5" />} tone="red" /><StatCard label="合同待收" value={currency(contracts.reduce((sum, contract) => sum + contract.amount - contract.received, 0), 0)} hint="全部执行中合同" icon={<FileText className="h-5 w-5" />} tone="amber" /></div>
    <Card className="mt-4">
      <div className="flex flex-col gap-3 border-b border-line px-4 pt-2 lg:flex-row lg:items-center lg:justify-between"><Tabs items={[{ key: 'all', label: '全部企业' }, { key: 'pending', label: '待收 / 部分收' }, { key: 'overdue', label: '欠费企业', badge: String(receivables.filter((item) => item.status === '已逾期').length) }]} value={tab} onChange={setTab} className="border-b-0" /><div className="flex gap-2 pb-2"><SearchInput className="w-[220px]" /><button onClick={() => setTab('all')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted"><Filter className="h-3.5 w-3.5" /> 筛选</button></div></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-xs"><thead className="bg-slate-50/80 text-[10px] font-medium text-muted"><tr><th className="px-4 py-3">客户名称</th><th className="px-3 py-3">所属期</th><th className="px-3 py-3">应收项目</th><th className="px-3 py-3">应收金额</th><th className="px-3 py-3">已收</th><th className="px-3 py-3">未收</th><th className="px-3 py-3">到期日</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{filtered.map((item) => <tr key={item.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{item.clientName}</td><td className="px-3 py-3 text-muted">{item.period}</td><td className="px-3 py-3 text-muted">{item.item}</td><td className="px-3 py-3 font-medium text-ink">{currency(item.amount)}</td><td className="px-3 py-3 text-emerald-600">{currency(item.received)}</td><td className="px-3 py-3 text-muted">{currency(item.amount - item.received)}</td><td className="px-3 py-3 text-muted">{item.dueDate}</td><td className="px-3 py-3"><StatusBadge>{item.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{item.owner}</td><td className="px-3 py-3">{item.status !== '已收款' ? <button onClick={() => pay(item.id, item.clientName)} className="rounded-md bg-brand-50 px-2 py-1 text-[10px] font-medium text-brand-700 hover:bg-brand-100">登记收款</button> : <span className="text-[10px] text-muted">已核销</span>}</td></tr>)}</tbody></table></div>
    </Card>
    <div className="mt-4 grid gap-4 xl:grid-cols-2"><Card><CardHeader title="回款进度" description="按客户等级统计本期回款率" /><div className="space-y-4 p-5">{['A 级客户', 'B 级客户', 'C 级客户'].map((label, index) => <div key={label}><div className="mb-1.5 flex items-center justify-between text-[11px]"><span className="text-muted">{label}</span><span className="font-medium text-ink">{[94, 78, 46][index]}%</span></div><ProgressBar value={[94, 78, 46][index]} tone={index === 2 ? 'red' : index === 1 ? 'brand' : 'green'} /></div>)}</div></Card><Card><CardHeader title="催收建议" description="AI 根据欠费账龄和合同状态生成" action={<BarChart3 className="h-4 w-4 text-brand-500" />} /><div className="space-y-2 p-5">{receivables.filter((item) => item.status === '已逾期').map((item) => <div key={item.id} className="flex items-center gap-3 rounded-lg border border-line p-3"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-500"><CalendarClock className="h-4 w-4" /></div><div className="min-w-0 flex-1"><div className="truncate text-[11px] font-medium text-ink">{item.clientName}</div><div className="text-[9px] text-muted">逾期 {currency(item.amount - item.received)} · 负责人 {item.owner}</div></div><button onClick={() => toast({ title: '催收提醒已生成', description: `${item.clientName} · ${currency(item.amount - item.received)}`, tone: 'success' })} className="text-[10px] font-medium text-brand-600">催收</button></div>)}</div></Card></div>
  </div>
}

export function ContractsReview() {
  const { contracts, updateContract, apiMode, toast } = useAppStore()
  const review = contracts.filter((item) => item.status === '审核中' || item.status === '待提交')
  const activate = async (contract: Contract) => {
    try {
      const updated = await activateContractApi(contract.id)
      updateContract(contract.id, updated)
      toast({ title: '合同已审核通过', description: contract.no, tone: 'success' })
    } catch (error) {
      toast({ title: '合同审核失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  const reject = async (contract: Contract) => {
    try {
      const updated = await rejectContractApi(contract.id, '合同信息不完整，退回修改')
      updateContract(contract.id, updated)
      toast({ title: '合同已驳回', description: contract.no, tone: 'info' })
    } catch (error) {
      toast({ title: '驳回失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="合同管理" title="合同审核" description="审核新签、变更和续签合同；通过后自动生成应收，驳回后进入审核不通过。" /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="待审核" value={String(review.length)} hint="含待提交" icon={<ClipboardCheck className="h-5 w-5" />} tone="amber" /><StatCard label="执行中" value={String(contracts.filter((item) => item.status === '执行中').length)} hint="已生成应收" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="审核不通过" value={String(contracts.filter((item) => item.status === '审核不通过').length)} hint="需修改后重提" icon={<AlertTriangle className="h-5 w-5" />} tone="red" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">合同编号</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">服务</th><th className="px-3 py-3">金额</th><th className="px-3 py-3">起止日期</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{review.map((contract) => <tr key={contract.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-brand-600">{contract.no}</td><td className="px-3 py-3 font-medium text-ink">{contract.clientName}</td><td className="px-3 py-3 text-muted">{contract.service}</td><td className="px-3 py-3 text-ink">{currency(contract.amount)}</td><td className="px-3 py-3 text-muted">{contract.startDate} 至 {contract.endDate}</td><td className="px-3 py-3 text-muted">{contract.owner}</td><td className="px-3 py-3"><StatusBadge>{contract.status}</StatusBadge></td><td className="px-3 py-3"><button onClick={() => activate(contract)} className="text-[10px] font-medium text-emerald-600">审核通过</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => reject(contract)} className="text-[10px] text-red-500">驳回</button></td></tr>)}</tbody></table></div>{review.length === 0 && <EmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="暂无待审核合同" description="新签或续签合同会进入这里。" />}</Card></div>
}

export function ContractRenewals() {
  const { contracts, addContract, apiMode, toast } = useAppStore()
  const [active, setActive] = useState<Contract | null>(null)
  const [form, setForm] = useState({ startDate: '2027-01-01', endDate: '2027-12-31', amount: '0' })
  const renewals = contracts.filter((item) => item.renewDays <= 30)
  const openRenew = (contract: Contract) => {
    setActive(contract)
    setForm({ startDate: '2027-01-01', endDate: '2027-12-31', amount: String(contract.amount) })
  }
  const renew = async () => {
    if (!active) return
    if (apiMode) {
      try {
        const created = await renewContractApi(active.id, { startDate: form.startDate, endDate: form.endDate, amount: Number(form.amount) })
        addContract(created)
        setActive(null)
        toast({ title: '续签合同已创建', description: `${created.no} · ${created.clientName}`, tone: 'success' })
      } catch (error) {
        toast({ title: '续签失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    addContract({ ...active, id: `ct-${Date.now()}`, no: `HT-2027-${String(contracts.length + 1).padStart(4, '0')}`, status: '审核中', received: 0, startDate: form.startDate, endDate: form.endDate, amount: Number(form.amount) })
    setActive(null)
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="合同管理" title="续签管理" description="合同到期前 30 天自动进入续签池，支持批量发起。" /><SimpleListPage title="续签管理" description="点击发起续签，审核通过后进入执行中。" items={renewals} variant="renewal" onAction={openRenew} actionLabel="发起续签" /><Modal open={Boolean(active)} onClose={() => setActive(null)} title="发起续签" description={active ? `${active.no} · ${active.clientName}` : ''} footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setActive(null)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={renew}>创建续签合同</button></>}><div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] text-muted">开始日期</label><Input type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">结束日期</label><Input type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} /></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">合同金额</label><Input type="number" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></div></div></Modal></div>
}

export function ContractDispatch() {
  const { contracts, toast } = useAppStore()
  const [rows, setRows] = useState<WorkOrderApi[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [form, setForm] = useState({ contractId: contracts[0]?.id || '', project: '', owner: '张敏', dueDate: '2026-12-20', note: '' })

  const refresh = () => {
    getWorkOrdersApi().then(setRows).catch((error) => toast({ title: '合同工单加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])
  useEffect(() => { if (!form.contractId && contracts[0]) setForm((value) => ({ ...value, contractId: contracts[0].id })) }, [contracts, form.contractId])

  const create = async () => {
    const contract = contracts.find((item) => item.id === form.contractId)
    if (!contract || !form.project) { toast({ title: '请选择合同并填写工单项目', tone: 'warning' }); return }
    try {
      const created = await createWorkOrderApi({ contractId: contract.id, clientId: contract.clientId, project: form.project, type: '合同服务', owner: form.owner, dueDate: form.dueDate || null, note: form.note })
      setRows((items) => [created, ...items])
      setOpen(false)
      setForm((value) => ({ ...value, project: '', note: '' }))
      toast({ title: '合同工单已创建', description: created.no, tone: 'success' })
    } catch (error) {
      toast({ title: '创建失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const advance = async (row: WorkOrderApi) => {
    setBusy(row.id)
    try {
      const progress = Math.min(100, row.progress + 25)
      const updated = await updateWorkOrderApi(row.id, { progress, status: progress >= 100 ? '已完成' : '处理中', step: progress >= 100 ? '已完成' : row.step === '待开始' ? '执行中' : row.step })
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: progress >= 100 ? '合同工单已完成' : '工单进度已推进', description: `${updated.no} · ${updated.progress}%`, tone: 'success' })
    } catch (error) {
      toast({ title: '推进失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  return <div className="animate-fade-up"><PageHeader eyebrow="合同管理" title="合同派工" description="把合同服务范围拆解为可跟踪的工单和步骤；工单写入后端。" actions={<button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Plus className="h-4 w-4" /> 新增工单</button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="合同工单" value={String(rows.length)} hint="当前租户" icon={<ClipboardCheck className="h-5 w-5" />} /><StatCard label="进行中" value={String(rows.filter((row) => row.status !== '已完成').length)} hint="待推进" icon={<CalendarClock className="h-5 w-5" />} tone="amber" /><StatCard label="已完成" value={String(rows.filter((row) => row.status === '已完成').length)} hint="已回填进度" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">派工单号</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">工单项目</th><th className="px-3 py-3">当前步骤</th><th className="px-3 py-3">完成度</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-brand-600">{row.no}</td><td className="px-3 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.project}</td><td className="px-3 py-3"><StatusBadge>{row.step}</StatusBadge></td><td className="px-3 py-3"><div className="flex items-center gap-2"><ProgressBar value={row.progress} className="w-20" /><span className="text-[10px] text-muted">{row.progress}%</span></div></td><td className="px-3 py-3 text-muted">{row.owner}</td><td className="px-3 py-3"><button disabled={busy === row.id || row.status === '已完成'} onClick={() => advance(row)} className="text-[10px] font-medium text-brand-600 disabled:text-slate-300">{row.status === '已完成' ? '已完成' : '推进 25%'}</button></td></tr>)}</tbody></table></div>{rows.length === 0 && <EmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="暂无合同工单" description="点击新增工单拆解合同服务。" />}</Card><Modal open={open} onClose={() => setOpen(false)} title="新增合同工单" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={create}>创建工单</button></>}><div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">合同 *</label><Select value={form.contractId} onChange={(event) => setForm({ ...form, contractId: event.target.value })}>{contracts.map((contract) => <option key={contract.id} value={contract.id}>{contract.no} · {contract.clientName}</option>)}</Select></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">工单项目 *</label><Input value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })} placeholder="如：年度汇算资料收集" /></div><div><label className="mb-1 block text-[11px] text-muted">负责人</label><Input value={form.owner} onChange={(event) => setForm({ ...form, owner: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">截止日期</label><Input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">备注</label><Textarea value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} /></div></div></Modal></div>
}

export function ContractSettings() {
  return <SettingsPanel title="合同设置" description="合同模板、编号规则、审批流与续签提醒。" items={[{ label: '合同编号规则', value: 'HT-{YYYY}-{0000}' }, { label: '默认审批流', value: '主管 → 租户管理员' }, { label: '到期提醒', value: '到期前 30 / 15 / 7 天' }, { label: '电子签章', value: '未开通（后续接入）' }]} toggles={['新签合同需要双人复核', '合同到期自动进入续签池', '收费计划随合同自动生成']} />
}

export function FeesReview() {
  const { toast } = useAppStore()
  const [rows, setRows] = useState<Receivable[]>([])
  const [busy, setBusy] = useState('')

  const refresh = () => {
    getReceivablesApi().then(setRows).catch((error) => toast({ title: '应收加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])

  const writeOff = async (row: Receivable) => {
    setBusy(row.id)
    try {
      const updated = await writeOffReceivableApi(row.id, '收费审核核销')
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: '应收已核销', description: `${row.clientName} · ${currency(row.amount - row.received)}`, tone: 'success' })
    } catch (error) {
      toast({ title: '核销失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  const refund = async (row: Receivable) => {
    if (row.received <= 0) { toast({ title: '该应收没有已收金额可退', tone: 'warning' }); return }
    setBusy(row.id)
    try {
      const updated = await refundReceivableApi(row.id, row.received, '收费审核退款')
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: '退款已登记', description: `${row.clientName} · 退回 ${currency(row.received)}`, tone: 'success' })
    } catch (error) {
      toast({ title: '退款失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  const pending = rows.filter((row) => row.status !== '已收款' && row.status !== '已核销')
  return <div className="animate-fade-up"><PageHeader eyebrow="收费管理" title="收费审核" description="审核减免、退款和坏账核销；核销/退款会写回应收与客户欠费。" actions={<button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><RefreshCw className="h-4 w-4 text-brand-500" /> 刷新</button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="待审核应收" value={String(pending.length)} hint="未收款/部分收款" icon={<ClipboardCheck className="h-5 w-5" />} tone="amber" /><StatCard label="待收金额" value={currency(pending.reduce((sum, row) => sum + Math.max(0, row.amount - row.received), 0))} hint="当前租户" icon={<WalletCards className="h-5 w-5" />} tone="red" /><StatCard label="已收款" value={String(rows.filter((row) => row.status === '已收款').length)} hint="本页统计" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[960px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">客户</th><th className="px-3 py-3">期间</th><th className="px-3 py-3">应收项目</th><th className="px-3 py-3">应收</th><th className="px-3 py-3">已收</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">到期日</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{pending.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.period}</td><td className="px-3 py-3 text-muted">{row.item}</td><td className="px-3 py-3 text-ink">{currency(row.amount)}</td><td className="px-3 py-3 text-muted">{currency(row.received)}</td><td className="px-3 py-3"><StatusBadge>{row.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{row.dueDate}</td><td className="px-3 py-3"><button disabled={busy === row.id} onClick={() => writeOff(row)} className="text-[10px] font-medium text-brand-600 disabled:opacity-50">核销</button><span className="mx-1.5 text-slate-300">|</span><button disabled={busy === row.id || row.received <= 0} onClick={() => refund(row)} className="text-[10px] text-red-500 disabled:text-slate-300">退款</button></td></tr>)}</tbody></table></div>{pending.length === 0 && <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="没有待审核应收" description="所有应收已收款或已核销。" />}</Card></div>
}

export function FeesProgress() {
  const { toast } = useAppStore()
  const [rows, setRows] = useState<Receivable[]>([])
  useEffect(() => {
    getReceivablesApi().then(setRows).catch((error) => toast({ title: '收费进度加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }, [])
  const total = rows.reduce((sum, item) => sum + item.amount, 0)
  const received = rows.reduce((sum, item) => sum + item.received, 0)
  const rate = total > 0 ? (received / total) * 100 : 0
  const today = new Date('2026-12-05T00:00:00+08:00').getTime()
  const buckets = [
    { label: '未逾期', test: (days: number) => days <= 0 },
    { label: '1-30 天', test: (days: number) => days > 0 && days <= 30 },
    { label: '31-60 天', test: (days: number) => days > 30 && days <= 60 },
    { label: '60 天以上', test: (days: number) => days > 60 },
  ].map((bucket) => {
    const bucketRows = rows.filter((row) => bucket.test(Math.floor((today - new Date(`${row.dueDate}T00:00:00+08:00`).getTime()) / 86400000)))
    const amount = bucketRows.reduce((sum, row) => sum + Math.max(0, row.amount - row.received), 0)
    return { ...bucket, amount, count: bucketRows.length }
  })
  const maxAmount = Math.max(1, ...buckets.map((bucket) => bucket.amount))
  return <div className="animate-fade-up"><PageHeader eyebrow="收费管理" title="收费进度" description="按部门、顾问、客户等级查看回款进度和欠费账龄；数据来自应收接口。" /><div className="grid gap-4 xl:grid-cols-3"><Card><CardHeader title="本期回款率" /><div className="p-5"><div className="text-4xl font-semibold text-ink">{rate.toFixed(1)}%</div><ProgressBar value={rate} className="mt-3" /><div className="mt-4 grid grid-cols-2 gap-3 text-center"><div className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] text-muted">已收</div><div className="mt-1 text-sm font-semibold text-emerald-600">{currency(received)}</div></div><div className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] text-muted">未收</div><div className="mt-1 text-sm font-semibold text-red-500">{currency(total - received)}</div></div></div></div></Card><Card className="xl:col-span-2"><CardHeader title="账龄分布" description="按逾期天数和未收金额统计" /><div className="space-y-4 p-5">{buckets.map((bucket) => <div key={bucket.label}><div className="mb-1.5 flex justify-between text-[11px]"><span className="text-muted">{bucket.label} · {bucket.count} 笔</span><span className="font-medium text-ink">{currency(bucket.amount)}</span></div><ProgressBar value={bucket.amount / maxAmount * 100} tone={bucket.label === '60 天以上' ? 'red' : 'brand'} /></div>)}</div></Card></div><Card className="mt-4"><CardHeader title="欠费客户明细" /><div className="divide-y divide-line">{rows.filter((row) => row.status !== '已收款' && row.status !== '已核销').map((row) => <div key={row.id} className="flex items-center justify-between px-5 py-3"><div><div className="text-xs font-medium text-ink">{row.clientName}</div><div className="mt-0.5 text-[9px] text-muted">{row.period} · {row.item} · {row.owner}</div></div><div className="text-right"><div className="text-xs font-semibold text-red-500">{currency(row.amount - row.received)}</div><div className="text-[9px] text-muted">{row.status}</div></div></div>)}</div></Card></div>
}

export function FeesSettings() {
  return <SettingsPanel title="收费设置" description="收费项目、计费规则、催收模板与对账设置。" items={[{ label: '默认收费项目', value: '代理记账服务费' }, { label: '计费周期', value: '按月 / 按季 / 按年' }, { label: '逾期规则', value: '到期后 3 天标记逾期' }, { label: '催收模板', value: '短信 + 微信 + 站内信' }]} toggles={['到期前 5 天自动提醒', '逾期后自动生成催收任务', '收款后自动通知客户']} />
}

function SimpleListPage({ title, description, items, variant, onAction, actionLabel }: { title: string; description: string; items: any[]; variant: 'contract' | 'renewal' | 'fee'; onAction?: (item: any) => void; actionLabel?: string }) {
  return <div className="animate-fade-up"><PageHeader eyebrow={variant === 'fee' ? '收费管理' : '合同管理'} title={title} description={description} /><Card><div className="overflow-x-auto"><table className="w-full min-w-[880px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">编号 / 客户</th><th className="px-3 py-3">事项</th><th className="px-3 py-3">金额</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">日期</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{items.map((item) => <tr key={item.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{item.clientName}<div className="mt-0.5 text-[9px] text-muted">{item.no || item.period}</div></td><td className="px-3 py-3 text-muted">{item.service || item.item}</td><td className="px-3 py-3 font-medium text-ink">{currency(item.amount)}</td><td className="px-3 py-3"><StatusBadge>{item.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{item.endDate || item.dueDate}</td><td className="px-3 py-3 text-muted">{item.owner}</td><td className="px-3 py-3"><button onClick={() => onAction?.(item)} className="text-[10px] font-medium text-brand-600">{actionLabel || (variant === 'renewal' ? '发起续签' : '审核')}</button></td></tr>)}</tbody></table></div>{items.length === 0 && <EmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="暂无待处理事项" description="新的审核或续签事项会自动出现在这里。" />}</Card></div>
}

function SettingsPanel({ title, description, items, toggles }: { title: string; description: string; items: { label: string; value: string }[]; toggles: string[] }) {
  const { toast } = useAppStore()
  const [states, setStates] = useState<boolean[]>(toggles.map(() => true))
  const [saving, setSaving] = useState(false)
  const settingKey = `ui:${title}`
  useEffect(() => {
    getSettingApi(settingKey).then((setting) => {
      const saved = setting.value?.toggles
      if (Array.isArray(saved) && saved.length === toggles.length) setStates(saved.map(Boolean))
    }).catch(() => {})
  }, [settingKey, toggles.length])
  const save = async () => {
    setSaving(true)
    try {
      await putSettingApi(settingKey, { toggles: states, items })
      toast({ title: '设置已保存', description: title, tone: 'success' })
    } catch (error) {
      toast({ title: '保存设置失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setSaving(false) }
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="设置" title={title} description={description} actions={<button onClick={save} disabled={saving} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white disabled:opacity-50"><CheckCircle2 className="h-4 w-4" /> {saving ? '保存中…' : '保存设置'}</button>} /><div className="grid gap-4 xl:grid-cols-2"><Card><CardHeader title="基础规则" /><div className="divide-y divide-line px-5">{items.map((item) => <div key={item.label} className="flex items-center justify-between py-3.5"><span className="text-xs text-muted">{item.label}</span><span className="text-xs font-medium text-ink">{item.value}</span></div>)}</div></Card><Card><CardHeader title="自动化开关" /><div className="space-y-4 p-5">{toggles.map((label, index) => <div key={label} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-xs text-ink">{label}</span><Toggle checked={states[index]} onChange={(value) => setStates((items) => items.map((item, i) => i === index ? value : item))} /></div>)}</div></Card></div></div>
}


export function ContractDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { contracts, updateContract, toast } = useAppStore()
  const [contract, setContract] = useState<Contract | null>(contracts.find((item) => item.id === id) || null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!id) return
    getContractApi(id).then(setContract).catch((error) => toast({ title: '合同加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }, [id])

  const act = async (action: 'activate' | 'reject' | 'renew') => {
    if (!contract) return
    setBusy(true)
    try {
      const updated = action === 'activate' ? await activateContractApi(contract.id) : action === 'reject' ? await rejectContractApi(contract.id, '详情页驳回') : await renewContractApi(contract.id, { startDate: contract.endDate, endDate: contract.endDate, amount: contract.amount })
      updateContract(updated.id, updated)
      setContract(updated)
      toast({ title: action === 'activate' ? '合同已审核通过' : action === 'reject' ? '合同已驳回' : '续签合同已创建', description: updated.no, tone: 'success' })
    } catch (error) {
      toast({ title: '操作失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }

  if (!contract) return <div className="animate-fade-up"><PageHeader eyebrow="合同管理" title="合同详情" description="正在加载合同…" /><Card><div className="p-10 text-center text-xs text-muted">合同不存在或正在加载</div></Card></div>
  const outstanding = contract.amount - contract.received
  return <div className="animate-fade-up">
    <PageHeader eyebrow="合同管理" title={`合同 ${contract.no}`} description={`${contract.clientName} · ${contract.service}`} actions={<><button onClick={() => navigate('/app/contracts')} className="h-9 rounded-lg border border-line bg-white px-3 text-xs text-muted">返回列表</button>{contract.status === '审核中' && <button onClick={() => act('activate')} disabled={busy} className="h-9 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white">审核通过</button>}</>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="合同金额" value={currency(contract.amount)} hint={contract.status} icon={<FileText className="h-5 w-5" />} />
      <StatCard label="已收" value={currency(contract.received)} hint={`回款率 ${contract.amount ? (contract.received / contract.amount * 100).toFixed(1) : 0}%`} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
      <StatCard label="未收" value={currency(outstanding)} hint="应收余额" icon={<WalletCards className="h-5 w-5" />} tone="red" />
      <StatCard label="到期日" value={contract.endDate} hint={`负责人 ${contract.owner}`} icon={<CalendarClock className="h-5 w-5" />} tone="amber" />
    </div>
    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <Card><CardHeader title="合同信息" /><div className="grid gap-4 p-5 sm:grid-cols-2">{[['合同编号', contract.no], ['客户', contract.clientName], ['服务内容', contract.service], ['合同金额', currency(contract.amount)], ['已收金额', currency(contract.received)], ['未收金额', currency(outstanding)], ['开始日期', contract.startDate], ['结束日期', contract.endDate], ['负责人', contract.owner], ['状态', contract.status]].map(([label, value]) => <div key={label}><div className="text-[10px] text-muted">{label}</div><div className="mt-1 text-xs font-medium text-ink">{value}</div></div>)}</div></Card>
      <Card><CardHeader title="合同操作" description="审核、驳回、续签和收费联动" /><div className="space-y-3 p-5">
        <button onClick={() => act('activate')} disabled={busy || contract.status === '执行中'} className="w-full rounded-lg bg-emerald-50 px-4 py-3 text-left text-xs font-medium text-emerald-700 disabled:opacity-50">审核通过并生成应收</button>
        <button onClick={() => act('reject')} disabled={busy || !['审核中', '待提交'].includes(contract.status)} className="w-full rounded-lg bg-red-50 px-4 py-3 text-left text-xs font-medium text-red-600 disabled:opacity-50">驳回合同</button>
        <button onClick={() => act('renew')} disabled={busy} className="w-full rounded-lg bg-brand-50 px-4 py-3 text-left text-xs font-medium text-brand-700">创建续签合同</button>
        <button onClick={() => navigate('/app/fees')} className="w-full rounded-lg border border-line px-4 py-3 text-left text-xs text-muted">查看收费与应收</button>
      </div></Card>
    </div>
  </div>
}
