import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Archive, BarChart3, CalendarClock, CheckCircle2, ClipboardCheck, FileSpreadsheet, Filter, ListChecks, MessageSquareText, Plus, RefreshCw, Search, Settings2, ShieldCheck, Users, Workflow } from 'lucide-react'
import { Card, CardHeader, EmptyState, Input, Modal, PageHeader, ProgressBar, SearchInput, Select, StatCard, StatusBadge, Tabs, Textarea, Toggle } from '../components/ui'
import { useAppStore } from '../store'
import { currency } from '../lib/format'
import { confirmChurnApi, createDocIntakeApi, createFollowUpApi, createLeadApi, createWorkOrderApi, getArchivesApi, getAuditLogsApi, getClientsApi, getDashboardSummaryApi, getDashboardTrendApi, getDocIntakesApi, getFollowUpsApi, getLeadsApi, getReceivablesApi, getRecycleClientsApi, getRisksApi, getSettingApi, getWorkOrdersApi, purgeClientApi, putSettingApi, requestChurnApi, restoreClientApi, restoreServiceApi, scanRisksApi, updateDocIntakeApi, updateWorkOrderApi } from '../lib/api'
import type { ArchiveApi, AuditLogApi, DashboardSummaryApi, DashboardTrendPointApi, DocIntakeApi, WorkOrderApi } from '../lib/api'
import type { Client, FollowUp, Lead, Receivable, RiskEvent } from '../types'

export function DashboardTasks() {
  const [tab, setTab] = useState('all')
  const { filings, risks, toast } = useAppStore()
  const tasks = [
    ...filings.filter((item) => item.status !== '已申报').map((item) => ({ id: `f-${item.id}`, title: `${item.clientName} ${item.taxTypes.join('、')}待申报`, clientName: item.clientName, owner: item.assignee, due: item.dueDate, priority: item.status === '申报失败' ? '高' : '中', type: '报税', status: item.status === '申报中' ? '进行中' : '待办' })),
    ...risks.filter((item) => item.status !== '已关闭' && item.status !== '已忽略').map((item) => ({ id: `r-${item.id}`, title: item.type, clientName: item.clientName, owner: item.owner, due: item.createdAt.slice(0, 10), priority: item.level === '高' ? '高' : '中', type: '风控', status: item.status === '处理中' ? '进行中' : '待办' })),
  ]
  const filtered = tasks.filter((task) => tab === 'all' || (tab === 'todo' && task.status === '待办') || (tab === 'doing' && task.status === '进行中') || (tab === 'done' && task.status === '已完成'))
  const high = tasks.filter((task) => task.priority === '高').length
  const doing = tasks.filter((task) => task.status === '进行中').length
  return <div className="animate-fade-up"><PageHeader eyebrow="待办中心" title="今日待办" description="聚合当前租户的申报与风控待办。" actions={<button onClick={() => toast({ title: '待办已刷新', description: `当前 ${tasks.length} 项`, tone: 'info' })} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><ListChecks className="h-4 w-4 text-brand-500" /> 刷新</button>} /><div className="grid gap-3 sm:grid-cols-4"><StatCard label="待办" value={String(tasks.length - doing)} hint={`高优先级 ${high}`} icon={<ListChecks className="h-5 w-5" />} tone="amber" /><StatCard label="进行中" value={String(doing)} hint="正在处理" icon={<Workflow className="h-5 w-5" />} tone="blue" /><StatCard label="已完成" value={String(filings.filter((item) => item.status === '已申报').length)} hint="已申报任务" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="高风险" value={String(risks.filter((item) => item.level === '高' && item.status !== '已关闭' && item.status !== '已忽略').length)} hint="风险事件" icon={<AlertTriangle className="h-5 w-5" />} tone="red" /></div><Card className="mt-4"><Tabs items={[{ key: 'all', label: '全部' }, { key: 'todo', label: '待办' }, { key: 'doing', label: '进行中' }, { key: 'done', label: '已完成' }]} value={tab} onChange={setTab} className="px-5" /><div className="divide-y divide-line">{filtered.map((task) => <div key={task.id} className="flex items-center gap-3 px-5 py-4 hover:bg-slate-50/60"><div className={`flex h-9 w-9 items-center justify-center rounded-xl ${task.priority === '高' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600'}`}><ClipboardCheck className="h-4 w-4" /></div><div className="min-w-0 flex-1"><div className="text-xs font-medium text-ink">{task.title}</div><div className="mt-0.5 text-[10px] text-muted">{task.clientName} · {task.owner} · 截止 {task.due}</div></div><StatusBadge tone={task.type === '报税' ? 'blue' : 'violet'}>{task.type}</StatusBadge><StatusBadge>{task.status}</StatusBadge></div>)}</div>{filtered.length === 0 && <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="今日待办已清空" description="新的待办会自动出现在这里。" />}</Card></div>
}

export function Analytics() {
  const { toast } = useAppStore()
  const [summary, setSummary] = useState<DashboardSummaryApi | null>(null)
  const [trend, setTrend] = useState<DashboardTrendPointApi[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [receivables, setReceivables] = useState<Receivable[]>([])

  useEffect(() => {
    Promise.all([getDashboardSummaryApi(), getDashboardTrendApi(), getClientsApi(), getReceivablesApi()])
      .then(([summaryData, trendData, clientData, receivableData]) => {
        setSummary(summaryData); setTrend(trendData); setClients(clientData); setReceivables(receivableData)
      })
      .catch((error) => toast({ title: '经营分析加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }, [])

  const annualRevenue = trend.reduce((sum, item) => sum + item.revenue, 0)
  const annualCollection = trend.reduce((sum, item) => sum + item.collection, 0)
  const general = clients.filter((client) => client.taxpayerType === '一般纳税人').length
  const small = clients.filter((client) => client.taxpayerType === '小规模纳税人').length
  const levelA = clients.filter((client) => client.level === 'A').length
  const levelB = clients.filter((client) => client.level === 'B').length
  const advisors = Array.from(new Set(clients.map((client) => client.advisor))).map((advisor) => {
    const owned = clients.filter((client) => client.advisor === advisor)
    const items = receivables.filter((item) => item.owner === advisor)
    const total = items.reduce((sum, item) => sum + item.amount, 0)
    const received = items.reduce((sum, item) => sum + item.received, 0)
    return { advisor, count: owned.length, rate: total > 0 ? received / total * 100 : 0 }
  }).sort((a, b) => b.count - a.count)
  const collectionRate = annualRevenue > 0 ? annualCollection / annualRevenue * 100 : 0

  return <div className="animate-fade-up"><PageHeader eyebrow="经营分析" title="经营分析" description="客户结构、收入、回款、申报效率和团队绩效；数据来自当前租户 API。" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="年度含税收入" value={currency(annualRevenue)} hint="近 12 个月销项" icon={<BarChart3 className="h-5 w-5" />} /><StatCard label="回款率" value={`${collectionRate.toFixed(1)}%`} hint={`已收 ${currency(annualCollection)}`} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="服务客户" value={String(summary?.serviceClients ?? clients.length)} hint={`一般 ${general} / 小规模 ${small}`} icon={<Users className="h-5 w-5" />} tone="blue" /><StatCard label="未收余额" value={currency(summary?.outstanding ?? 0)} hint={`${receivables.filter((item) => item.status !== '已收款').length} 笔待收`} icon={<FileSpreadsheet className="h-5 w-5" />} tone="red" /></div><div className="mt-4 grid gap-4 xl:grid-cols-2"><Card><CardHeader title="客户结构" /><div className="space-y-3 p-5">{[
    ['一般纳税人', general, clients.length ? general / clients.length * 100 : 0],
    ['小规模纳税人', small, clients.length ? small / clients.length * 100 : 0],
    ['A 级客户', levelA, clients.length ? levelA / clients.length * 100 : 0],
    ['B 级客户', levelB, clients.length ? levelB / clients.length * 100 : 0],
  ].map(([label, value, pct]) => <div key={String(label)}><div className="mb-1 flex justify-between text-[10px]"><span className="text-muted">{label}</span><span className="font-medium text-ink">{value} 户 · {Number(pct).toFixed(0)}%</span></div><ProgressBar value={Number(pct)} /></div>)}</div></Card><Card><CardHeader title="团队绩效" /><div className="space-y-3 p-5">{advisors.map((item) => <div key={item.advisor}><div className="mb-1 flex justify-between text-[10px]"><span className="text-muted">{item.advisor} · {item.count} 户</span><span className="font-medium text-ink">回款 {item.rate.toFixed(0)}%</span></div><ProgressBar value={item.rate} tone={item.rate > 85 ? 'green' : 'brand'} /></div>)}{advisors.length === 0 && <div className="text-center text-[10px] text-muted">暂无客户分配数据</div>}</div></Card></div><Card className="mt-4"><CardHeader title="关键结论" action={<BarChart3 className="h-4 w-4 text-brand-500" />} /><div className="grid gap-3 p-5 sm:grid-cols-3">{[`小规模客户占比 ${clients.length ? (small / clients.length * 100).toFixed(0) : 0}%，是增购重点。`, `A 级客户 ${levelA} 户，建议配置高级会计与季度经营复盘。`, `当前未收 ${currency(summary?.outstanding ?? 0)}，优先处理逾期 60 天以上应收。`].map((text) => <div key={text} className="rounded-xl bg-slate-50 p-3 text-[10px] leading-5 text-muted">{text}</div>)}</div></Card></div>
}

export function ClientRecycle() {
  const { toast } = useAppStore()
  const [rows, setRows] = useState<Client[]>([])
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState('')

  const refresh = () => {
    getRecycleClientsApi().then(setRows).catch((error) => toast({ title: '回收站加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])

  const filtered = rows.filter((row) => !query || row.name.includes(query) || row.taxNo.includes(query))

  const restore = async (row: Client) => {
    setBusy(row.id)
    try {
      await restoreClientApi(row.id)
      setRows((items) => items.filter((item) => item.id !== row.id))
      toast({ title: '客户已恢复', description: row.name, tone: 'success' })
    } catch (error) {
      toast({ title: '恢复失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  const purge = async (row: Client) => {
    setBusy(row.id)
    try {
      await purgeClientApi(row.id)
      setRows((items) => items.filter((item) => item.id !== row.id))
      toast({ title: '客户已彻底删除', description: row.name, tone: 'success' })
    } catch (error) {
      toast({ title: '彻底删除失败', description: error instanceof Error ? error.message : '请先处理合同和应收', tone: 'error' })
    } finally { setBusy('') }
  }

  return <div className="animate-fade-up"><PageHeader eyebrow="客户管理" title="回收站" description="已删除客户保留 30 天，可恢复或彻底删除；仍有合同/应收的客户禁止彻底删除。" actions={<button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><RefreshCw className="h-4 w-4 text-brand-500" /> 刷新</button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="回收站客户" value={String(rows.length)} hint="来自服务端软删除数据" icon={<Archive className="h-5 w-5" />} /><StatCard label="本月删除" value={String(rows.filter((row) => row.createdAt?.slice(0, 7) === '2026-12').length)} hint="按创建日期近似" icon={<CalendarClock className="h-5 w-5" />} tone="amber" /><StatCard label="可恢复" value={String(rows.length)} hint="30 天内可恢复" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /></div><Card className="mt-4"><div className="flex items-center justify-between border-b border-line p-4"><SearchInput className="w-[240px]" value={query} onChange={setQuery} placeholder="搜索已删除客户" /><span className="text-[10px] text-muted">共 {filtered.length} 户</span></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业名称</th><th className="px-3 py-3">税号</th><th className="px-3 py-3">创建日期</th><th className="px-3 py-3">服务顾问</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{filtered.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{row.name}</td><td className="px-3 py-3 text-muted">{row.taxNo}</td><td className="px-3 py-3 text-muted">{row.createdAt}</td><td className="px-3 py-3 text-muted">{row.advisor}</td><td className="px-3 py-3"><StatusBadge tone="gray">已删除</StatusBadge></td><td className="px-3 py-3"><button disabled={busy === row.id} onClick={() => restore(row)} className="text-[10px] font-medium text-brand-600 disabled:opacity-50">恢复</button><span className="mx-1.5 text-slate-300">|</span><button disabled={busy === row.id} onClick={() => purge(row)} className="text-[10px] text-red-500 disabled:opacity-50">彻底删除</button></td></tr>)}</tbody></table></div>{filtered.length === 0 && <EmptyState icon={<Archive className="h-5 w-5" />} title="回收站为空" description="删除客户后会出现在这里。" />}</Card></div>
}

export function ChurnReview() {
  const { toast } = useAppStore()
  const [rows, setRows] = useState<Client[]>([])
  const [tab, setTab] = useState<'pending' | 'active'>('pending')
  const [busy, setBusy] = useState('')

  const refresh = () => {
    getClientsApi().then(setRows).catch((error) => toast({ title: '客户加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])

  const pending = rows.filter((row) => row.status === '流失预警')
  const active = rows.filter((row) => row.status === '服务中')
  const data = tab === 'pending' ? pending : active

  const request = async (row: Client) => {
    setBusy(row.id)
    try {
      const updated = await requestChurnApi(row.id)
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: '已发起流失审核', description: row.name, tone: 'info' })
    } catch (error) {
      toast({ title: '发起失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  const confirm = async (row: Client) => {
    setBusy(row.id)
    try {
      const updated = await confirmChurnApi(row.id)
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: '客户已确认流失', description: row.name, tone: 'success' })
    } catch (error) {
      toast({ title: '操作失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  const restore = async (row: Client) => {
    setBusy(row.id)
    try {
      const updated = await restoreServiceApi(row.id)
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: '已恢复服务', description: row.name, tone: 'success' })
    } catch (error) {
      toast({ title: '恢复失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  return <div className="animate-fade-up"><PageHeader eyebrow="客户管理" title="流失审核" description="审核流失预警、确认流失或恢复服务；所有动作写入审计日志。" /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="待审核" value={String(pending.length)} hint="流失预警客户" icon={<AlertTriangle className="h-5 w-5" />} tone="amber" /><StatCard label="服务中" value={String(active.length)} hint="可发起流失审核" icon={<Users className="h-5 w-5" />} tone="green" /><StatCard label="已流失" value={String(rows.filter((row) => row.status === '已流失').length)} hint="不再计入服务客户" icon={<Archive className="h-5 w-5" />} tone="red" /></div><Card className="mt-4"><div className="border-b border-line px-4 pt-2"><Tabs items={[{ key: 'pending', label: '待审核', badge: String(pending.length) }, { key: 'active', label: '服务中', badge: String(active.length) }]} value={tab} onChange={(value) => setTab(value as 'pending' | 'active')} className="border-b-0" /></div><div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业名称</th><th className="px-3 py-3">税号</th><th className="px-3 py-3">服务顾问</th><th className="px-3 py-3">等级</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{data.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{row.name}</td><td className="px-3 py-3 text-muted">{row.taxNo}</td><td className="px-3 py-3 text-muted">{row.advisor}</td><td className="px-3 py-3 text-muted">{row.level}</td><td className="px-3 py-3"><StatusBadge tone={row.status === '流失预警' ? 'amber' : 'green'}>{row.status}</StatusBadge></td><td className="px-3 py-3">{tab === 'pending' ? <><button disabled={busy === row.id} onClick={() => confirm(row)} className="text-[10px] font-medium text-red-500 disabled:opacity-50">确认流失</button><span className="mx-1.5 text-slate-300">|</span><button disabled={busy === row.id} onClick={() => restore(row)} className="text-[10px] font-medium text-brand-600 disabled:opacity-50">恢复服务</button></> : <button disabled={busy === row.id} onClick={() => request(row)} className="text-[10px] font-medium text-amber-600 disabled:opacity-50">发起流失审核</button>}</td></tr>)}</tbody></table></div>{data.length === 0 && <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title="暂无待审核客户" description="可切换到服务中发起流失审核。" />}</Card></div>
}

export function ClientSettings() {
  return <SettingsGrid title="客户设置" description="客户编号、标签、等级、流失规则和交接流程。" items={[['客户编号规则', 'KH-{YYYY}-{0000}'], ['默认客户等级', 'B'], ['流失预警规则', '连续 2 期欠费或 30 天未登录'], ['回收站保留期', '30 天'], ['交接流程', '主管审核 → 新会计确认 → 客户通知']]} toggles={['新客户自动创建服务档案', '客户流失需主管审核', '交接时自动冻结敏感凭证']} />
}

export function CrmLeads() {
  const { apiMode, toast } = useAppStore()
  const [leads, setLeads] = useState<Lead[]>([])
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', contact: '', phone: '', source: '官网表单', stage: '初步接触', expectedFee: '1000', owner: '周航', nextFollowUp: '', note: '' })
  const refresh = () => {
    if (!apiMode) return
    getLeadsApi().then(setLeads).catch((error) => toast({ title: '线索加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [apiMode])
  const create = async () => {
    if (!form.name) { toast({ title: '请填写企业名称', tone: 'warning' }); return }
    const payload = { ...form, expectedFee: Number(form.expectedFee), nextFollowUp: form.nextFollowUp || null }
    if (apiMode) {
      try {
        const created = await createLeadApi(payload)
        setLeads((items) => [created, ...items])
        setOpen(false)
        toast({ title: '线索已创建', description: created.name, tone: 'success' })
      } catch (error) {
        toast({ title: '创建线索失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '线索必须写入后端数据库。', tone: 'error' })
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="商务管理" title="待开发客户" description="线索池、跟进阶段、转化率和分配规则。" actions={<><button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Filter className="h-4 w-4 text-brand-500" /> 刷新</button><button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Plus className="h-4 w-4" /> 新增线索</button></>} /><div className="grid gap-3 sm:grid-cols-4"><StatCard label="线索总数" value={String(leads.length)} hint="来自数据库" icon={<Users className="h-5 w-5" />} /><StatCard label="跟进中" value={String(leads.filter((item) => !['已成交', '已流失'].includes(item.stage)).length)} hint="未关闭线索" icon={<MessageSquareText className="h-5 w-5" />} tone="blue" /><StatCard label="预计月费" value={currency(leads.reduce((sum, item) => sum + item.expectedFee, 0), 0)} hint="线索合计" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="待跟进" value={String(leads.filter((item) => item.nextFollowUp).length)} hint="已设置下次跟进" icon={<AlertTriangle className="h-5 w-5" />} tone="amber" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[940px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业名称</th><th className="px-3 py-3">联系人</th><th className="px-3 py-3">来源</th><th className="px-3 py-3">阶段</th><th className="px-3 py-3">预计月费</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">下次跟进</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{leads.map((lead) => <tr key={lead.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{lead.name}</td><td className="px-3 py-3 text-muted">{lead.contact || '—'}<div className="text-[9px]">{lead.phone}</div></td><td className="px-3 py-3 text-muted">{lead.source || '—'}</td><td className="px-3 py-3"><StatusBadge tone="blue">{lead.stage}</StatusBadge></td><td className="px-3 py-3 text-ink">{currency(lead.expectedFee, 0)}</td><td className="px-3 py-3 text-muted">{lead.owner || '—'}</td><td className="px-3 py-3 text-muted">{lead.nextFollowUp || '—'}</td><td className="px-3 py-3 text-brand-600">跟进</td></tr>)}</tbody></table></div></Card><Modal open={open} onClose={() => setOpen(false)} title="新增线索" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={create}>保存</button></>}><div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">企业名称 *</label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">联系人</label><Input value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">电话</label><Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">来源</label><Select value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })}><option>官网表单</option><option>老客户转介绍</option><option>直播引流</option><option>电话营销</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">阶段</label><Select value={form.stage} onChange={(event) => setForm({ ...form, stage: event.target.value })}><option>初步接触</option><option>需求沟通</option><option>方案报价</option><option>已成交</option><option>已流失</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">预计月费</label><Input type="number" value={form.expectedFee} onChange={(event) => setForm({ ...form, expectedFee: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">负责人</label><Input value={form.owner} onChange={(event) => setForm({ ...form, owner: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">下次跟进</label><Input type="date" value={form.nextFollowUp} onChange={(event) => setForm({ ...form, nextFollowUp: event.target.value })} /></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">备注</label><Textarea value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} /></div></div></Modal></div>
}

export function CrmFollowUps() {
  const { apiMode, clients: storeClients, toast } = useAppStore()
  const [rows, setRows] = useState<FollowUp[]>([])
  const [form, setForm] = useState({ targetName: '', method: '电话', content: '', owner: '张敏' })
  const refresh = () => {
    if (!apiMode) return
    getFollowUpsApi().then(setRows).catch((error) => toast({ title: '跟进记录加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [apiMode])
  const save = async () => {
    if (!form.targetName || !form.content) { toast({ title: '请填写客户和跟进内容', tone: 'warning' }); return }
    if (apiMode) {
      try {
        const created = await createFollowUpApi(form)
        setRows((items) => [created, ...items])
        setForm({ targetName: '', method: '电话', content: '', owner: '张敏' })
        toast({ title: '跟进记录已保存', tone: 'success' })
      } catch (error) {
        toast({ title: '保存跟进失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '跟进记录必须写入后端数据库。', tone: 'error' })
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="商务管理" title="客户跟进" description="记录沟通、报价、拜访和转化，形成客户经营时间线。" /><div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]"><Card><CardHeader title="跟进记录" action={<button onClick={refresh} className="text-[10px] text-brand-600">刷新</button>} /><div className="divide-y divide-line">{rows.map((row) => <div key={row.id} className="px-5 py-4"><div className="flex items-center justify-between"><span className="text-xs font-medium text-ink">{row.targetName}</span><StatusBadge tone="blue">{row.method}</StatusBadge></div><p className="mt-2 text-[10px] leading-5 text-muted">{row.content}</p><div className="mt-1 text-[9px] text-muted">{row.owner || '—'} · {row.createdAt.slice(0, 16).replace('T', ' ')}</div></div>)}</div></Card><Card><CardHeader title="新增跟进" /><div className="space-y-3 p-5"><div><label className="mb-1 block text-[11px] text-muted">客户</label><Select value={form.targetName} onChange={(event) => setForm({ ...form, targetName: event.target.value })}><option value="">请选择客户</option>{storeClients.map((client) => <option key={client.id} value={client.name}>{client.name}</option>)}</Select></div><div><label className="mb-1 block text-[11px] text-muted">跟进方式</label><Select value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}><option>电话</option><option>微信</option><option>拜访</option><option>邮件</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">跟进内容</label><Textarea value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} placeholder="记录沟通要点、客户诉求和下一步动作…" /></div><button onClick={save} className="h-9 w-full rounded-lg bg-brand-500 text-xs font-medium text-white">保存跟进</button></div></Card></div></div>
}

export function FieldWork() {
  const { clients, toast } = useAppStore()
  const [rows, setRows] = useState<WorkOrderApi[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [form, setForm] = useState({ clientId: '', project: '', owner: '张敏', dueDate: '2026-12-15', note: '' })

  const refresh = () => {
    getWorkOrdersApi().then(setRows).catch((error) => toast({ title: '派工加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])
  useEffect(() => { if (!form.clientId && clients[0]) setForm((value) => ({ ...value, clientId: clients[0].id })) }, [clients, form.clientId])

  const create = async () => {
    if (!form.clientId || !form.project) { toast({ title: '请选择客户并填写项目', tone: 'warning' }); return }
    try {
      const created = await createWorkOrderApi({ clientId: form.clientId, project: form.project, type: '外勤', owner: form.owner, dueDate: form.dueDate || null, note: form.note })
      setRows((items) => [created, ...items])
      setOpen(false)
      setForm((value) => ({ ...value, project: '', note: '' }))
      toast({ title: '外勤派工已创建', description: created.no, tone: 'success' })
    } catch (error) {
      toast({ title: '创建派工失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const advance = async (row: WorkOrderApi) => {
    setBusy(row.id)
    try {
      const progress = Math.min(100, row.progress + 20)
      const updated = await updateWorkOrderApi(row.id, { progress, step: progress >= 100 ? '已完成' : row.step === '待开始' ? '执行中' : row.step, status: progress >= 100 ? '已完成' : '处理中' })
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: progress >= 100 ? '派工已完成' : '进度已推进', description: `${updated.no} · ${updated.progress}%`, tone: 'success' })
    } catch (error) {
      toast({ title: '推进失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  return <div className="animate-fade-up"><PageHeader eyebrow="商务管理" title="外勤派工" description="外勤任务、路线、拍照上传和客户确认；工单进度实时保存到后端。" actions={<button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Plus className="h-4 w-4" /> 新增派工</button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="外勤工单" value={String(rows.length)} hint="当前租户" icon={<Workflow className="h-5 w-5" />} /><StatCard label="进行中" value={String(rows.filter((row) => row.status !== '已完成').length)} hint="待推进" icon={<ClipboardCheck className="h-5 w-5" />} tone="amber" /><StatCard label="已完成" value={String(rows.filter((row) => row.status === '已完成').length)} hint="已回填进度" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">派工单号</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">外勤项目</th><th className="px-3 py-3">当前步骤</th><th className="px-3 py-3">完成度</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-brand-600">{row.no}</td><td className="px-3 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.project}</td><td className="px-3 py-3"><StatusBadge>{row.step}</StatusBadge></td><td className="px-3 py-3"><div className="flex items-center gap-2"><ProgressBar value={row.progress} className="w-20" /><span className="text-[10px] text-muted">{row.progress}%</span></div></td><td className="px-3 py-3 text-muted">{row.owner}</td><td className="px-3 py-3"><StatusBadge tone={row.status === '已完成' ? 'green' : 'amber'}>{row.status}</StatusBadge></td><td className="px-3 py-3"><button disabled={busy === row.id || row.status === '已完成'} onClick={() => advance(row)} className="text-[10px] font-medium text-brand-600 disabled:text-slate-300">{row.status === '已完成' ? '已完成' : '推进 20%'}</button></td></tr>)}</tbody></table></div>{rows.length === 0 && <EmptyState icon={<Workflow className="h-5 w-5" />} title="暂无外勤工单" description="点击新增派工创建第一张工单。" />}</Card><Modal open={open} onClose={() => setOpen(false)} title="新增外勤派工" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={create}>创建派工</button></>}><div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">客户 *</label><Select value={form.clientId} onChange={(event) => setForm({ ...form, clientId: event.target.value })}>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</Select></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">外勤项目 *</label><Input value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })} placeholder="如：工程发票资料交接" /></div><div><label className="mb-1 block text-[11px] text-muted">负责人</label><Input value={form.owner} onChange={(event) => setForm({ ...form, owner: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">截止日期</label><Input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">备注</label><Textarea value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} /></div></div></Modal></div>
}

export function DocIntake() {
  const { clients, toast } = useAppStore()
  const [rows, setRows] = useState<DocIntakeApi[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [form, setForm] = useState({ clientId: '', method: '快递', count: '20', handler: '张敏', receivedAt: '2026-12-05', note: '' })

  const refresh = () => {
    getDocIntakesApi().then(setRows).catch((error) => toast({ title: '理票记录加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])
  useEffect(() => { if (!form.clientId && clients[0]) setForm((value) => ({ ...value, clientId: clients[0].id })) }, [clients, form.clientId])

  const create = async () => {
    if (!form.clientId || Number(form.count) <= 0) { toast({ title: '请选择客户并填写票据张数', tone: 'warning' }); return }
    try {
      const created = await createDocIntakeApi({ clientId: form.clientId, method: form.method, count: Number(form.count), handler: form.handler, receivedAt: form.receivedAt || null, note: form.note })
      setRows((items) => [created, ...items])
      setOpen(false)
      toast({ title: '交票批次已登记', description: created.batchNo, tone: 'success' })
    } catch (error) {
      toast({ title: '登记失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const finish = async (row: DocIntakeApi) => {
    setBusy(row.id)
    try {
      const updated = await updateDocIntakeApi(row.id, { status: '已理票' })
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: '已完成理票', description: row.batchNo, tone: 'success' })
    } catch (error) {
      toast({ title: '更新失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  const pending = rows.filter((row) => row.status === '待理票')
  return <div className="animate-fade-up"><PageHeader eyebrow="理票登记" title="理票登记" description="登记客户交票批次、票据类型、张数和交接人；完成理票后状态回写数据库。" actions={<button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Plus className="h-4 w-4" /> 新增交票</button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="交票批次" value={String(rows.length)} hint="当前租户" icon={<FileSpreadsheet className="h-5 w-5" />} /><StatCard label="待理票" value={String(pending.length)} hint="需要处理" icon={<ClipboardCheck className="h-5 w-5" />} tone="amber" /><StatCard label="票据张数" value={String(rows.reduce((sum, row) => sum + row.count, 0))} hint="累计登记" icon={<FileSpreadsheet className="h-5 w-5" />} tone="blue" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[860px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">批次号</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">交票方式</th><th className="px-3 py-3">票据张数</th><th className="px-3 py-3">交接人</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-mono text-[10px] text-brand-600">{row.batchNo}</td><td className="px-3 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.method}</td><td className="px-3 py-3 text-muted">{row.count}</td><td className="px-3 py-3 text-muted">{row.handler}</td><td className="px-3 py-3"><StatusBadge tone={row.status === '已理票' ? 'green' : 'amber'}>{row.status}</StatusBadge></td><td className="px-3 py-3"><button disabled={busy === row.id || row.status === '已理票'} onClick={() => finish(row)} className="text-[10px] font-medium text-brand-600 disabled:text-slate-300">{row.status === '已理票' ? '已理票' : '完成理票'}</button></td></tr>)}</tbody></table></div>{rows.length === 0 && <EmptyState icon={<FileSpreadsheet className="h-5 w-5" />} title="暂无理票记录" description="点击新增交票登记第一批票据。" />}</Card><Modal open={open} onClose={() => setOpen(false)} title="新增交票批次" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={create}>登记批次</button></>}><div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">客户 *</label><Select value={form.clientId} onChange={(event) => setForm({ ...form, clientId: event.target.value })}>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</Select></div><div><label className="mb-1 block text-[11px] text-muted">交票方式</label><Select value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}><option>快递</option><option>上门</option><option>线上</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">票据张数</label><Input type="number" value={form.count} onChange={(event) => setForm({ ...form, count: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">交接人</label><Input value={form.handler} onChange={(event) => setForm({ ...form, handler: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">收票日期</label><Input type="date" value={form.receivedAt} onChange={(event) => setForm({ ...form, receivedAt: event.target.value })} /></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">备注</label><Textarea value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} /></div></div></Modal></div>
}

export function ArchiveExpiring() {
  const { toast } = useAppStore()
  const [rows, setRows] = useState<ArchiveApi[]>([])
  const [query, setQuery] = useState('')

  const refresh = () => {
    getArchivesApi().then(setRows).catch((error) => toast({ title: '到期档案加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])

  const today = new Date('2026-12-05T00:00:00+08:00').getTime()
  const expiring = rows
    .filter((row) => row.expiry && row.expiry !== '长期')
    .map((row) => ({ ...row, days: Math.ceil((new Date(`${row.expiry}T00:00:00+08:00`).getTime() - today) / 86400000) }))
    .filter((row) => row.days <= 90)
    .filter((row) => !query || row.clientName.includes(query) || row.name.includes(query))
    .sort((a, b) => a.days - b.days)

  return <div className="animate-fade-up"><PageHeader eyebrow="云档案" title="到期提醒" description="按到期日筛选未来 90 天内到期的证照、合同和银行资料；数据来自后端档案库。" actions={<button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><RefreshCw className="h-4 w-4 text-brand-500" /> 刷新</button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="90 天内到期" value={String(expiring.length)} hint="需要提前续办" icon={<CalendarClock className="h-5 w-5" />} tone="amber" /><StatCard label="已过期" value={String(expiring.filter((row) => row.days < 0).length)} hint="请立即处理" icon={<AlertTriangle className="h-5 w-5" />} tone="red" /><StatCard label="档案总数" value={String(rows.length)} hint="当前租户" icon={<Archive className="h-5 w-5" />} tone="blue" /></div><Card className="mt-4"><div className="flex items-center justify-between border-b border-line p-4"><SearchInput className="w-[260px]" value={query} onChange={setQuery} placeholder="搜索客户或文件名" /><span className="text-[10px] text-muted">按剩余天数升序</span></div><div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">文件名称</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">分类</th><th className="px-3 py-3">到期日</th><th className="px-3 py-3">剩余</th><th className="px-3 py-3">上传人</th></tr></thead><tbody className="divide-y divide-line">{expiring.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{row.name}</td><td className="px-3 py-3 text-muted">{row.clientName}</td><td className="px-3 py-3"><StatusBadge tone="blue">{row.category}</StatusBadge></td><td className="px-3 py-3 text-muted">{row.expiry}</td><td className="px-3 py-3"><StatusBadge tone={row.days < 0 ? 'red' : row.days <= 30 ? 'amber' : 'gray'}>{row.days < 0 ? `已过期 ${Math.abs(row.days)} 天` : `${row.days} 天`}</StatusBadge></td><td className="px-3 py-3 text-muted">{row.uploader}</td></tr>)}</tbody></table></div>{expiring.length === 0 && <EmptyState icon={<CalendarClock className="h-5 w-5" />} title="暂无即将到期档案" description="未来 90 天内没有到期资料。" />}</Card></div>
}

export function ArchiveSettings() {
  return <SettingsGrid title="归档设置" description="档案分类、命名规则、权限、保留期限和到期提醒。" items={[['档案分类', '证照 / 账务 / 税务 / 发票 / 合同 / 人事 / 银行'], ['命名规则', '{客户}-{分类}-{日期}-{版本}'], ['单文件上限', '10 MB'], ['客户空间上限', '1 GB'], ['保留期限', '税务档案 10 年']]} toggles={['上传自动识别分类', '文件版本保留 5 个', '到期前 30 天提醒', '客户可见档案需审批']} />
}

export function RiskEvents() {
  const { toast } = useAppStore()
  const [rows, setRows] = useState<RiskEvent[]>([])
  const [tab, setTab] = useState('open')
  const [busy, setBusy] = useState(false)

  const refresh = () => {
    getRisksApi().then(setRows).catch((error) => toast({ title: '风险事件加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])

  const scan = async () => {
    setBusy(true)
    try {
      const result = await scanRisksApi()
      await getRisksApi().then(setRows)
      toast({ title: '风险扫描完成', description: `扫描 ${result.scanned} 户，新增 ${result.created} 条风险`, tone: 'success' })
    } catch (error) {
      toast({ title: '扫描失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }

  const data = rows.filter((row) => tab === 'all' || (tab === 'open' && row.status !== '已关闭' && row.status !== '已忽略') || (tab === 'high' && row.level === '高'))
  return <div className="animate-fade-up"><PageHeader eyebrow="云风控" title="风险事件" description="基于欠费、合同到期、申报临期和档案缺失自动扫描生成风险事件。" actions={<button onClick={scan} disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-xs font-medium text-white disabled:opacity-60"><ShieldCheck className="h-4 w-4 text-brand-400" /> {busy ? '扫描中…' : '运行风险扫描'}</button>} /><div className="grid gap-3 sm:grid-cols-4"><StatCard label="风险总数" value={String(rows.length)} hint="当前租户" icon={<AlertTriangle className="h-5 w-5" />} /><StatCard label="未关闭" value={String(rows.filter((row) => row.status !== '已关闭' && row.status !== '已忽略').length)} hint="待处理" icon={<ListChecks className="h-5 w-5" />} tone="amber" /><StatCard label="高风险" value={String(rows.filter((row) => row.level === '高').length)} hint="优先处理" icon={<ShieldCheck className="h-5 w-5" />} tone="red" /><StatCard label="已关闭" value={String(rows.filter((row) => row.status === '已关闭').length)} hint="已闭环" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /></div><Card className="mt-4"><div className="flex flex-col gap-3 border-b border-line px-4 pt-2 lg:flex-row lg:items-center lg:justify-between"><Tabs items={[{ key: 'open', label: '未关闭', badge: String(rows.filter((row) => row.status !== '已关闭' && row.status !== '已忽略').length) }, { key: 'high', label: '高风险', badge: String(rows.filter((row) => row.level === '高').length) }, { key: 'all', label: '全部', badge: String(rows.length) }]} value={tab} onChange={setTab} className="border-b-0" /><button onClick={refresh} className="mb-2 inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted"><RefreshCw className="h-3.5 w-3.5" /> 刷新</button></div><div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">风险类型</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">等级</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">发现时间</th></tr></thead><tbody className="divide-y divide-line">{data.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{row.type}</td><td className="px-3 py-3 text-muted">{row.clientName}</td><td className="px-3 py-3"><StatusBadge tone={row.level === '高' ? 'red' : row.level === '中' ? 'amber' : 'blue'}>{row.level}</StatusBadge></td><td className="px-3 py-3"><StatusBadge>{row.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{row.owner}</td><td className="px-3 py-3 text-muted">{row.createdAt}</td></tr>)}</tbody></table></div>{data.length === 0 && <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title="暂无风险事件" description="点击运行风险扫描生成最新事件。" />}</Card></div>
}

export function RiskRules() {
  const { toast } = useAppStore()
  const defaults = [
    { code: 'R-012', name: '税负率偏离行业均值', threshold: 15, level: '高', enabled: true },
    { code: 'R-018', name: '连续零申报', threshold: 3, level: '高', enabled: true },
    { code: 'R-021', name: '合同到期未续签', threshold: 30, level: '中', enabled: true },
    { code: 'R-026', name: '服务费逾期', threshold: 30, level: '中', enabled: true },
    { code: 'R-031', name: '税局凭证长期未更新', threshold: 90, level: '低', enabled: true },
    { code: 'R-035', name: '服务档案完整度不足', threshold: 50, level: '低', enabled: false },
  ]
  const [rules, setRules] = useState(defaults)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    getSettingApi('risk:rules').then((setting) => {
      const saved = setting.value?.rules
      if (Array.isArray(saved) && saved.length) setRules(saved as typeof defaults)
    }).catch(() => {})
  }, [])
  const save = async () => {
    setSaving(true)
    try {
      await putSettingApi('risk:rules', { rules })
      toast({ title: '风险规则已保存', description: '阈值和启停状态已持久化。', tone: 'success' })
    } catch (error) {
      toast({ title: '保存失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setSaving(false) }
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="云风控" title="规则配置" description="配置风险规则、阈值、等级和启停；参数保存到租户设置。" actions={<button onClick={save} disabled={saving} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white disabled:opacity-60"><CheckCircle2 className="h-4 w-4" /> {saving ? '保存中…' : '保存规则'}</button>} /><div className="grid gap-3 xl:grid-cols-2">{rules.map((rule, index) => <Card key={rule.code} className="p-5"><div className="flex items-start justify-between"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><ShieldCheck className="h-4 w-4" /></div><div className="flex items-center gap-2"><StatusBadge tone={rule.enabled ? 'green' : 'gray'}>{rule.enabled ? '启用' : '停用'}</StatusBadge><Toggle checked={rule.enabled} onChange={(value) => setRules((items) => items.map((item, i) => i === index ? { ...item, enabled: value } : item))} /></div></div><div className="mt-3 text-xs font-semibold text-ink">{rule.code} · {rule.name}</div><div className="mt-3 flex items-center gap-2"><span className="text-[10px] text-muted">阈值</span><Input type="number" value={rule.threshold} onChange={(event) => setRules((items) => items.map((item, i) => i === index ? { ...item, threshold: Number(event.target.value) } : item))} className="h-8 w-24" /><span className="text-[10px] text-muted">等级</span><Select value={rule.level} onChange={(event) => setRules((items) => items.map((item, i) => i === index ? { ...item, level: event.target.value } : item))} className="h-8 w-20"><option>高</option><option>中</option><option>低</option></Select></div><div className="mt-2 text-[9px] text-muted">通知：站内信 + 短信 · 命中后自动分派给服务顾问</div></Card>)}</div></div>
}

export function SettingsPage({ section = 'base' }: { section?: string }) {
  const { tenantName, tenantTaxNo, toast } = useAppStore()
  const tabs = [{ key: 'base', label: '基础设置' }, { key: 'tax', label: '税种参数' }, { key: 'notifications', label: '通知模板' }, { key: 'integrations', label: '集成管理' }, { key: 'audit', label: '审计日志' }]
  const active = tabs.find((tab) => tab.key === section)?.key || 'base'
  return <div className="animate-fade-up"><PageHeader eyebrow="系统设置" title={tabs.find((tab) => tab.key === active)?.label || '系统设置'} description="平台级参数、税种、通知、集成和审计。" /><Card><Tabs items={tabs} value={active} onChange={() => {}} className="px-5" /><div className="p-5">{active === 'base' && <SettingsGrid title="基础设置" description="机构信息、编号规则和默认参数。" items={[['机构名称', tenantName], ['统一社会信用代码', tenantTaxNo], ['默认地区', '河北省·邯郸市'], ['客户编号规则', 'KH-{YYYY}-{0000}'], ['合同编号规则', 'HT-{YYYY}-{0000}'], ['数据保留', '税务档案 10 年']]} toggles={['新客户自动创建账套', '合同到期自动提醒', '敏感操作短信通知']} />}{active === 'tax' && <SettingsGrid title="税种参数" description="多省规则插件与默认税率；河北为参考实现。" items={[['当前税区', '河北省（默认）'], ['增值税一般纳税人', '13% / 9% / 6%'], ['增值税小规模', '3% 减按 1%'], ['企业所得税', '25%（小微优惠按政策）'], ['附加税费', '城建税 7% / 教育费附加 3% / 地方教育附加 2%'], ['个税', '累计预扣法']]} toggles={['申报前强制 AI 预检', '税负率异常提醒', '政策更新自动推送']} />}{active === 'notifications' && <SettingsGrid title="通知模板" description="站内信、短信、微信模板消息和邮件。" items={[['征期提醒', '征期前 7/3/1 天发送'], ['欠费催收', '逾期 3/7/15 天发送'], ['合同到期', '到期前 30/15/7 天发送'], ['AI 动作审批', '实时站内信 + 短信'], ['风险预警', '高优先级实时通知']]} toggles={['短信通知开启', '微信模板消息开启', '邮件通知开启', '夜间免打扰']} />}{active === 'integrations' && <IntegrationSettings />}{active === 'audit' && <AuditLogTable />}</div></Card></div>
}

function IntegrationSettings() {
  const { toast } = useAppStore()
  const providers = [
    { key: 'etax', name: '河北电子税务局', fields: [['endpoint','接口地址'],['appKey','AppKey'],['secret','密钥']] },
    { key: 'wechat', name: '微信支付', fields: [['merchantId','商户号'],['apiKey','API Key'],['notifyUrl','回调地址']] },
    { key: 'alipay', name: '支付宝', fields: [['appId','AppID'],['privateKey','私钥'],['notifyUrl','回调地址']] },
    { key: 'einvoice', name: '数电票服务', fields: [['endpoint','接口地址'],['token','Token']] },
    { key: 'sms', name: '短信服务', fields: [['webhookUrl','Webhook URL'],['token','Token']] },
    { key: 'minio', name: '对象存储 MinIO', fields: [['endpoint','Endpoint'],['bucket','Bucket'],['accessKey','AccessKey'],['secretKey','SecretKey']] },
  ]
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    getSettingApi('integrations').then((setting) => {
      const saved = setting.value?.values
      if (saved && typeof saved === 'object') setValues(saved as Record<string, string>)
    }).catch(() => {})
  }, [])
  const set = (key: string, value: string) => setValues((items) => ({ ...items, [key]: value }))
  const save = async () => {
    setSaving(true)
    try {
      await putSettingApi('integrations', { values })
      toast({ title: '集成配置已保存', description: '真实联调前请确认密钥与回调地址', tone: 'success' })
    } catch (error) {
      toast({ title: '保存失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setSaving(false) }
  }
  return <div><div className="mb-4 flex items-center justify-between"><div><h3 className="text-sm font-semibold text-ink">外部集成配置</h3><p className="mt-1 text-[10px] text-muted">密钥只保存在租户设置中；生产环境建议改用 KMS/环境变量托管。</p></div><button onClick={save} disabled={saving} className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white disabled:opacity-60">{saving ? '保存中…' : '保存配置'}</button></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{providers.map((provider) => <Card key={provider.key} className="p-4"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-ink">{provider.name}</span><StatusBadge tone={Object.keys(values).some((key) => key.startsWith(provider.key + '.')) ? 'green' : 'gray'}>{Object.keys(values).some((key) => key.startsWith(provider.key + '.')) ? '已配置' : '未配置'}</StatusBadge></div><div className="mt-3 space-y-2">{provider.fields.map(([field, label]) => <div key={field}><label className="mb-1 block text-[9px] text-muted">{label}</label><Input value={values[`${provider.key}.${field}`] || ''} onChange={(event) => set(`${provider.key}.${field}`, event.target.value)} placeholder={label} /></div>)}</div></Card>)}</div></div>
}

function AuditLogTable() {
  const { toast } = useAppStore()
  const [rows, setRows] = useState<AuditLogApi[]>([])
  useEffect(() => {
    getAuditLogsApi().then(setRows).catch((error) => toast({ title: '审计日志加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }, [toast])
  return <div className="overflow-hidden rounded-xl border border-line"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">时间</th><th className="px-3 py-3">操作人</th><th className="px-3 py-3">动作</th><th className="px-3 py-3">对象</th><th className="px-3 py-3">详情</th><th className="px-3 py-3">结果</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 text-muted">{row.createdAt.slice(0, 19).replace('T', ' ')}</td><td className="px-3 py-3 text-ink">{row.actorName}</td><td className="px-3 py-3 text-muted">{row.action}</td><td className="px-3 py-3 text-muted">{row.objectType}{row.objectId ? ` / ${row.objectId.slice(0, 8)}` : ''}</td><td className="max-w-[320px] truncate px-3 py-3 text-muted">{Object.keys(row.detail || {}).length ? JSON.stringify(row.detail) : '—'}</td><td className="px-3 py-3"><StatusBadge tone="green">成功</StatusBadge></td></tr>)}</tbody></table>{rows.length === 0 && <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title="暂无审计日志" description="登录和业务操作会自动写入审计日志。" />}</div>
}

function SettingsGrid({ title, description, items, toggles }: { title: string; description: string; items: string[][]; toggles: string[] }) {
  const { toast } = useAppStore()
  const settingKey = `ui:${title}`
  const [states, setStates] = useState<boolean[]>(toggles.map(() => true))
  const [saving, setSaving] = useState(false)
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
  return <div><div className="mb-4 flex items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-ink">{title}</h3><p className="mt-1 text-[10px] text-muted">{description}</p></div><button onClick={save} disabled={saving} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-[10px] font-medium text-white disabled:opacity-50"><CheckCircle2 className="h-3.5 w-3.5" /> {saving ? '保存中…' : '保存设置'}</button></div><div className="grid gap-4 xl:grid-cols-2"><div className="divide-y divide-line rounded-xl border border-line px-4">{items.map(([label, value]) => <div key={label} className="flex items-center justify-between py-3.5"><span className="text-xs text-muted">{label}</span><span className="max-w-[55%] text-right text-xs font-medium text-ink">{value}</span></div>)}</div><div className="space-y-3 rounded-xl border border-line p-4">{toggles.map((label, index) => <div key={label} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-xs text-ink">{label}</span><Toggle checked={states[index]} onChange={(value) => setStates((current) => current.map((item, i) => i === index ? value : item))} /></div>)}</div></div></div>
}

export function NotFound() {
  const navigate = useNavigate()
  return <div className="flex min-h-[60vh] flex-col items-center justify-center text-center"><div className="text-6xl font-semibold text-brand-200">404</div><div className="mt-3 text-lg font-semibold text-ink">页面不存在</div><div className="mt-1 text-xs text-muted">该页面地址不存在或已移动，请返回工作台继续。</div><button onClick={() => navigate('/app/dashboard')} className="mt-4 h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white">返回工作台</button></div>
}
