import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardCheck, Download, ExternalLink, FileCheck2, FileSpreadsheet, FileText, Landmark, ListChecks, RefreshCw, Sparkles, Users } from 'lucide-react'
import { Card, CardHeader, EmptyState, PageHeader, ProgressBar, StatCard, StatusBadge } from '../components/ui'
import { generateComplianceTasksApi, getComplianceTasksApi, getFilingsApi, precheckFilingApi, submitFilingApi, updateComplianceTaskApi } from '../lib/api'
import { useAppStore } from '../store'
import { currency } from '../lib/format'
import type { ComplianceTaskApi } from '../lib/api'

export function TaxBatch() {
  const navigate = useNavigate()
  const { filings, updateFiling, apiMode, toast } = useAppStore()
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const pending = filings.filter((item) => item.status !== '已申报')
  const selectedRows = pending.filter((item) => selected.includes(item.id))
  const estimated = selectedRows.reduce((sum, item) => sum + item.amount, 0)
  const toggle = (id: string) => setSelected((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id])
  const allChecked = pending.length > 0 && pending.every((item) => selected.includes(item.id))
  const run = async () => {
    if (selected.length === 0) { toast({ title: '请选择要申报的企业', tone: 'warning' }); return }
    setBusy(true)
    let success = 0
    const failed: string[] = []
    for (const id of selected) {
      const task = pending.find((item) => item.id === id)
      if (!task) continue
      try {
        if (apiMode) {
          const check = await precheckFilingApi(id)
          if (!check.passed) { failed.push(`${task.clientName}：${check.issues.join('；')}`); continue }
          const updated = await submitFilingApi(id)
          updateFiling(id, updated)
        } else {
          updateFiling(id, { status: '已申报', progress: 100 })
        }
        success += 1
      } catch (error) {
        failed.push(`${task.clientName}：${error instanceof Error ? error.message : '提交失败'}`)
      }
    }
    setSelected([])
    setBusy(false)
    toast({ title: failed.length ? `批量申报完成 ${success} 户，失败 ${failed.length} 户` : `批量申报完成 ${success} 户`, description: failed[0], tone: failed.length ? 'warning' : 'success' })
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="批量申报" title="批量申报" description="按当前未申报任务批量预检并提交，失败项会保留在列表中。" actions={<button onClick={run} disabled={busy || selected.length === 0} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white disabled:opacity-50"><ListChecks className="h-4 w-4" /> {busy ? '提交中…' : `批量申报（${selected.length}）`}</button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="可批量申报" value={String(pending.length)} hint="未申报 / 待确认 / 失败" icon={<ListChecks className="h-5 w-5" />} /><StatCard label="已选择" value={String(selected.length)} hint={`预计税款 ${currency(estimated)}`} icon={<ClipboardCheck className="h-5 w-5" />} tone="blue" /><StatCard label="提交方式" value="逐户预检" hint="通过后自动提交" icon={<RefreshCw className="h-5 w-5" />} tone="green" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3"><input type="checkbox" checked={allChecked} onChange={() => setSelected(allChecked ? [] : pending.map((item) => item.id))} /></th><th className="px-3 py-3">企业</th><th className="px-3 py-3">税种</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">预计税款</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{pending.map((item) => <tr key={item.id} className="table-row-hover"><td className="px-4 py-3"><input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} /></td><td className="px-3 py-3 font-medium text-ink">{item.clientName}</td><td className="px-3 py-3 text-muted">{item.taxTypes.join('、')}</td><td className="px-3 py-3"><StatusBadge>{item.status}</StatusBadge></td><td className="px-3 py-3 text-ink">{currency(item.amount)}</td><td className="px-3 py-3 text-muted">{item.assignee}</td><td className="px-3 py-3"><button onClick={() => navigate('/app/tax/overview')} className="text-[10px] font-medium text-brand-600">单户申报</button></td></tr>)}</tbody></table></div>{pending.length === 0 && <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="没有待申报任务" description="当前征期的申报任务已全部完成。" />}</Card></div>
}

function TaxTypePage({ title, eyebrow, type, description }: { title: string; eyebrow: string; type: string; description: string }) {
  const navigate = useNavigate()
  const { filings } = useAppStore()
  const rows = filings.filter((item) => item.taxTypes.some((tax) => tax.includes(type)))
  const filed = rows.filter((item) => item.status === '已申报').length
  const failed = rows.filter((item) => item.status === '申报失败').length
  const total = rows.reduce((sum, item) => sum + item.amount, 0)
  return <div className="animate-fade-up"><PageHeader eyebrow={eyebrow} title={title} description={description} actions={<button onClick={() => navigate('/app/tax/overview')} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Sparkles className="h-4 w-4" /> 进入智能申报</button>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="申报任务" value={String(rows.length)} hint="含本税种的任务" icon={<Users className="h-5 w-5" />} /><StatCard label="已申报" value={String(filed)} hint={rows.length ? `完成率 ${(filed / rows.length * 100).toFixed(1)}%` : '暂无任务'} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="税额合计" value={currency(total, 0)} hint="任务预计税款" icon={<Landmark className="h-5 w-5" />} tone="blue" /><StatCard label="异常" value={String(failed)} hint="需要人工处理" icon={<AlertTriangle className="h-5 w-5" />} tone="red" /></div><Card className="mt-4"><CardHeader title={`${title}任务`} description="点击任务进入申报工作台。" /><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业</th><th className="px-3 py-3">税种</th><th className="px-3 py-3">税额</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">所属期</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.taxTypes.join('、')}</td><td className="px-3 py-3 text-ink">{currency(row.amount)}</td><td className="px-3 py-3"><StatusBadge>{row.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{row.period}</td><td className="px-3 py-3"><button onClick={() => navigate('/app/tax/overview')} className="text-[10px] font-medium text-brand-600">申报</button></td></tr>)}</tbody></table></div>{rows.length === 0 && <EmptyState icon={<FileSpreadsheet className="h-5 w-5" />} title="暂无任务" description="当前没有匹配该税种的申报任务。" />}</Card></div>
}

export function TaxIIT() {
  return <TaxTypePage title="个税申报" eyebrow="个税极速申报" type="个税" description="从工资表汇总个税申报任务，支持累计预扣与批量提交。" />
}

export function TaxSocial() {
  return <TaxTypePage title="社保费申报" eyebrow="社保费申报" type="社保费" description="从工资表汇总社保费申报任务，核对参保人数和缴费金额。" />
}

export function TaxSingle() {
  const navigate = useNavigate()
  const { filings } = useAppStore()
  const cards = [
    ['增值税及附加税费', '增值税'], ['企业所得税', '企业所得税'], ['个人所得税', '个税'], ['社保费', '社保费'], ['印花税', '印花税'], ['财务报表', '财务报表'],
  ].map(([label, type]) => ({ label, type, count: filings.filter((item) => item.taxTypes.some((tax) => tax.includes(type))).length }))
  return <div className="animate-fade-up"><PageHeader eyebrow="单税种批量" title="单税种批量" description="按税种查看当前征期任务数量，并进入对应申报列表。" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{cards.map((item) => <Card key={item.label} className="p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-float"><div className="flex items-start justify-between"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><FileText className="h-5 w-5" /></div><StatusBadge tone="blue">{item.count} 个任务</StatusBadge></div><div className="mt-3 text-sm font-semibold text-ink">{item.label}</div><p className="mt-1 text-[10px] leading-5 text-muted">按当前租户申报任务实时统计。</p><button onClick={() => navigate('/app/tax/overview')} className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium text-brand-600">进入申报列表 <ArrowRight className="h-3 w-3" /></button></Card>)}</div></div>
}

export function TaxProgress() {
  const { filings } = useAppStore()
  const filed = filings.filter((item) => item.status === '已申报').length
  const completion = filings.length ? filed / filings.length * 100 : 0
  const owners = Array.from(new Set(filings.map((item) => item.assignee))).map((name) => {
    const rows = filings.filter((item) => item.assignee === name)
    const done = rows.filter((item) => item.status === '已申报').length
    return { name, total: rows.length, done, rate: rows.length ? done / rows.length * 100 : 0 }
  })
  const exceptions = filings.filter((item) => item.status !== '已申报')
  return <div className="animate-fade-up"><PageHeader eyebrow="报税进度" title="报税进度" description="按负责人查看申报完成率和异常任务。" /><div className="grid gap-4 xl:grid-cols-3"><Card><CardHeader title="整体完成率" /><div className="p-5"><div className="text-4xl font-semibold text-ink">{completion.toFixed(1)}%</div><ProgressBar value={completion} className="mt-3" /><div className="mt-4 grid grid-cols-2 gap-3 text-center"><div className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] text-muted">已申报</div><div className="mt-1 text-lg font-semibold text-emerald-600">{filed}</div></div><div className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] text-muted">待申报</div><div className="mt-1 text-lg font-semibold text-amber-600">{filings.length - filed}</div></div></div></div></Card><Card className="xl:col-span-2"><CardHeader title="会计申报进度" description="按负责人统计" /><div className="space-y-4 p-5">{owners.map((owner) => <div key={owner.name}><div className="mb-1.5 flex justify-between text-[11px]"><span className="text-muted">{owner.name} · {owner.done}/{owner.total}</span><span className="font-medium text-ink">{owner.rate.toFixed(0)}%</span></div><ProgressBar value={owner.rate} tone={owner.rate < 50 ? 'red' : owner.rate < 80 ? 'brand' : 'green'} /></div>)}{owners.length === 0 && <div className="py-8 text-center text-xs text-muted">暂无申报任务。</div>}</div></Card></div><Card className="mt-4"><CardHeader title="待处理申报" /><div className="divide-y divide-line">{exceptions.map((item) => <div key={item.id} className="flex items-center justify-between px-5 py-3"><div><div className="text-xs font-medium text-ink">{item.clientName}</div><div className="mt-0.5 text-[9px] text-muted">{item.taxTypes.join('、')} · {item.assignee}</div></div><StatusBadge tone={item.status === '申报失败' ? 'red' : 'amber'}>{item.status}</StatusBadge></div>)}{exceptions.length === 0 && <div className="px-5 py-10 text-center text-xs text-muted">所有申报任务已完成。</div>}</div></Card></div>
}

function ClientTaskPage({ title, eyebrow, description, task }: { title: string; eyebrow: string; description: string; task: string }) {
  const navigate = useNavigate()
  const { clients } = useAppStore()
  const done = clients.filter((client) => client.completeness >= 80).length
  return <div className="animate-fade-up"><PageHeader eyebrow={eyebrow} title={title} description={description} actions={<button onClick={() => navigate('/app/clients')} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><FileCheck2 className="h-4 w-4" /> 进入客户管理</button>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="客户总数" value={String(clients.length)} hint="当前租户" icon={<FileText className="h-5 w-5" />} /><StatCard label="资料较完整" value={String(done)} hint="完整度 ≥ 80%" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="待补充" value={String(clients.length - done)} hint={task} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业名称</th><th className="px-3 py-3">服务顾问</th><th className="px-3 py-3">资料完整度</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{clients.map((client) => <tr key={client.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{client.name}</td><td className="px-3 py-3 text-muted">{client.advisor}</td><td className="px-3 py-3"><div className="flex items-center gap-2"><ProgressBar value={client.completeness} className="w-20" /><span className="text-[10px] text-muted">{client.completeness}%</span></div></td><td className="px-3 py-3"><StatusBadge tone={client.completeness >= 80 ? 'green' : 'amber'}>{client.completeness >= 80 ? '可处理' : '待补充'}</StatusBadge></td><td className="px-3 py-3"><button onClick={() => navigate(`/app/clients/${client.id}`)} className="text-[10px] font-medium text-brand-600">{task}</button></td></tr>)}</tbody></table></div></Card></div>
}

function ComplianceTaskPage({ type, title, eyebrow, description }: { type: string; title: string; eyebrow: string; description: string }) {
  const { toast } = useAppStore()
  const [tasks, setTasks] = useState<ComplianceTaskApi[]>([])
  const [year, setYear] = useState(2026)
  const [busy, setBusy] = useState(false)

  const refresh = () => {
    getComplianceTasksApi(type, year).then(setTasks).catch((error) => toast({ title: '任务加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [type, year])

  const generate = async () => {
    setBusy(true)
    try {
      const result = await generateComplianceTasksApi(type, year)
      await getComplianceTasksApi(type, year).then(setTasks)
      toast({ title: '年度任务已生成', description: `新增 ${result.created} 户`, tone: 'success' })
    } catch (error) {
      toast({ title: '生成失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }

  const submit = async (task: ComplianceTaskApi) => {
    setBusy(true)
    try {
      const updated = await updateComplianceTaskApi(task.id, { status: '已提交' })
      setTasks((items) => items.map((item) => item.id === task.id ? updated : item))
      toast({ title: '已提交', description: updated.receiptNo ? `回执 ${updated.receiptNo}` : task.clientName, tone: 'success' })
    } catch (error) {
      toast({ title: '提交失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }

  const done = tasks.filter((task) => task.status === '已提交' || task.status === '已完成').length
  return <div className="animate-fade-up"><PageHeader eyebrow={eyebrow} title={title} description={description} actions={<><select value={year} onChange={(event) => setYear(Number(event.target.value))} className="h-9 rounded-lg border border-line bg-white px-3 text-xs text-ink"><option value={2026}>2026 年</option><option value={2025}>2025 年</option></select><button onClick={generate} disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white disabled:opacity-60"><FileCheck2 className="h-4 w-4" /> {busy ? '生成中…' : '生成年度任务'}</button></>} /><div className="grid gap-3 sm:grid-cols-4"><StatCard label="任务总数" value={String(tasks.length)} hint={`${year} 年`} icon={<FileText className="h-5 w-5" />} /><StatCard label="已提交" value={String(done)} hint={tasks.length ? `完成率 ${(done / tasks.length * 100).toFixed(1)}%` : '暂无任务'} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="待办理" value={String(tasks.length - done)} hint="需要跟进" icon={<ClipboardCheck className="h-5 w-5" />} tone="amber" /><StatCard label="回执归档" value={String(tasks.filter((task) => task.receiptNo).length)} hint="已生成回执号" icon={<Landmark className="h-5 w-5" />} tone="blue" /></div><Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业名称</th><th className="px-3 py-3">任务类型</th><th className="px-3 py-3">年度</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">截止日</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">回执号</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{tasks.map((task) => <tr key={task.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{task.clientName}</td><td className="px-3 py-3 text-muted">{task.type}</td><td className="px-3 py-3 text-muted">{task.year}</td><td className="px-3 py-3 text-muted">{task.assignee}</td><td className="px-3 py-3 text-muted">{task.deadline || '—'}</td><td className="px-3 py-3"><StatusBadge tone={task.status === '已提交' || task.status === '已完成' ? 'green' : 'amber'}>{task.status}</StatusBadge></td><td className="px-3 py-3 font-mono text-[10px] text-muted">{task.receiptNo || '—'}</td><td className="px-3 py-3"><button disabled={busy || task.status === '已提交' || task.status === '已完成'} onClick={() => submit(task)} className="text-[10px] font-medium text-brand-600 disabled:text-slate-300">{task.status === '已提交' ? '已提交' : '提交'}</button></td></tr>)}</tbody></table></div>{tasks.length === 0 && <EmptyState icon={<FileCheck2 className="h-5 w-5" />} title="暂无年度任务" description="点击生成年度任务为当前客户批量创建。" />}</Card></div>
}

export function TaxBusinessReport() {
  return <ComplianceTaskPage type="工商年报" title="工商年报" eyebrow="工商年报" description="按年度为客户生成工商年报任务，提交后生成回执号并进入归档。" />
}

export function TaxAnnual() {
  return <ComplianceTaskPage type="企业汇算清缴" title="企业汇算清缴" eyebrow="企业汇算清缴" description="按年度为客户生成汇算清缴任务，提交后生成回执号并进入归档。" />
}

export function TaxArchive() {
  const navigate = useNavigate()
  const { filings } = useAppStore()
  return <div className="animate-fade-up"><PageHeader eyebrow="报税档案" title="报税档案" description="展示已提交申报的回执号和归档状态。" actions={<button onClick={() => navigate('/app/archive')} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Download className="h-4 w-4 text-brand-500" /> 云档案</button>} /><Card><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业名称</th><th className="px-3 py-3">所属期</th><th className="px-3 py-3">税额</th><th className="px-3 py-3">申报状态</th><th className="px-3 py-3">回执号</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{filings.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.period}</td><td className="px-3 py-3 text-ink">{currency(row.amount)}</td><td className="px-3 py-3"><StatusBadge>{row.status}</StatusBadge></td><td className="px-3 py-3 font-mono text-[10px] text-muted">{row.receiptNo || '—'}</td><td className="px-3 py-3"><button onClick={() => navigate('/app/archive')} className="text-[10px] font-medium text-brand-600">查看档案</button></td></tr>)}</tbody></table></div></Card></div>
}

export function TaxMissed() {
  const { filings, updateFiling, toast } = useAppStore()
  const [busy, setBusy] = useState(false)
  const check = async () => {
    setBusy(true)
    try {
      const rows = await getFilingsApi()
      rows.forEach((row) => updateFiling(row.id, row))
      toast({ title: '漏报检查完成', description: `已同步 ${rows.length} 个申报任务。`, tone: 'success' })
    } catch (error) {
      toast({ title: '漏报检查失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }
  const missed = filings.filter((item) => item.status !== '已申报')
  return <div className="animate-fade-up"><PageHeader eyebrow="漏报税检查" title="漏报税检查" description="基于当前申报任务识别未申报和异常企业。" actions={<button onClick={check} disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white disabled:opacity-50"><RefreshCw className="h-4 w-4" /> {busy ? '检查中…' : '立即检查'}</button>} /><div className="mb-4 rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-3 text-[11px] leading-5 text-brand-800">共 {filings.length} 个申报任务，其中 <b>{missed.length} 个未完成</b>。数据来自当前租户申报任务。</div><Card><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业名称</th><th className="px-3 py-3">税种</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">截止日</th><th className="px-3 py-3">负责人</th></tr></thead><tbody className="divide-y divide-line">{missed.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.taxTypes.join('、')}</td><td className="px-3 py-3"><StatusBadge tone={row.status === '申报失败' ? 'red' : 'amber'}>{row.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{row.dueDate}</td><td className="px-3 py-3 text-muted">{row.assignee}</td></tr>)}</tbody></table></div>{missed.length === 0 && <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="没有漏报" description="当前征期任务已全部完成。" />}</Card></div>
}

export function TaxQuickLinks() {
  const links = [
    ['电子税务局', '河北电子税务局', 'https://etax.hebei.chinatax.gov.cn', '增值税、企业所得税、财务报表申报'],
    ['自然人电子税务局', '个税扣缴客户端', 'https://etax.chinatax.gov.cn', '工资薪金、经营所得、专项附加扣除'],
    ['社保费管理客户端', '河北省社保费', '', '社保费申报、缴费、明细查询'],
    ['工商年报系统', '国家企业信用信息公示系统', 'https://www.gsxt.gov.cn', '企业年度报告、公示信息'],
    ['发票查验平台', '全国增值税发票查验平台', 'https://inv-veri.chinatax.gov.cn', '发票真伪查验、异常发票核查'],
    ['政策法规库', '国家税务总局', 'https://www.chinatax.gov.cn', '最新政策、法规、解读'],
  ]
  return <div className="animate-fade-up"><PageHeader eyebrow="高频跳转" title="高频跳转" description="常用税局、社保、工商和政策网站。" /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{links.map(([title, subtitle, url, desc]) => <Card key={title} className="p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-float"><div className="flex items-start justify-between"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><ExternalLink className="h-5 w-5" /></div><StatusBadge tone="blue">{url ? '外部' : '客户端'}</StatusBadge></div><div className="mt-3 text-sm font-semibold text-ink">{title}</div><div className="mt-0.5 text-[10px] text-muted">{subtitle}</div><p className="mt-2 text-[10px] leading-5 text-muted">{desc}</p>{url ? <a href={url} target="_blank" rel="noreferrer" className="mt-3 block truncate text-[9px] text-brand-600">{url}</a> : <div className="mt-3 text-[9px] text-muted">请在客户端中打开</div>}</Card>)}</div></div>
}
