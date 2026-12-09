import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, CalendarCheck, CheckCircle2, ChevronRight, ClipboardCheck, Download, ExternalLink, FileCheck2, Landmark, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import { Card, CardHeader, Drawer, PageHeader, ProgressBar, SearchInput, Select, StatCard, StatusBadge, Tabs } from '../components/ui'
import { useAppStore } from '../store'
import { getFilingsApi, precheckFilingApi, submitFilingApi } from '../lib/api'
import { currency } from '../lib/format'

export function TaxOverview() {
  const navigate = useNavigate()
  const { filings, updateFiling, apiMode, toast, setAiOpen } = useAppStore()
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState('2026-11')
  const [active, setActive] = useState<string | null>(null)
  const [step, setStep] = useState(0)
  const [precheckIssues, setPrecheckIssues] = useState<string[]>([])
  const [precheckPassed, setPrecheckPassed] = useState<boolean | null>(null)
  const task = filings.find((item) => item.id === active)
  const filtered = filings.filter((item) => (period === 'all' || item.period === period) && (!query || item.clientName.includes(query) || item.taxTypes.some((type) => type.includes(query))) && (tab === 'all' || (tab === 'pending' && item.status !== '已申报') || (tab === 'done' && item.status === '已申报') || (tab === 'failed' && item.status === '申报失败')))
  const filed = filings.filter((item) => item.status === '已申报').length
  const pendingConfirm = filings.filter((item) => item.status === '待确认' || item.status === '申报中').length
  const failed = filings.filter((item) => item.status === '申报失败').length
  const totalAmount = filings.reduce((sum, item) => sum + item.amount, 0)
  const taxDistribution = Object.entries(filings.reduce<Record<string, number>>((acc, item) => {
    item.taxTypes.forEach((type) => { acc[type] = (acc[type] || 0) + 1 })
    return acc
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const exportScreenshot = () => {
    const header = ['企业名称', '税种', '所属期', '申报状态', '进度', '预计税款', '负责人', '截止日', '回执号']
    const lines = filtered.map((item) => [item.clientName, item.taxTypes.join('、'), item.period, item.status, `${item.progress}%`, item.amount, item.assignee, item.dueDate, item.receiptNo || ''].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    const blob = new Blob(['\ufeff' + [header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url; link.download = `申报截图_${period}_${new Date().toISOString().slice(0, 10)}.csv`; link.click()
    URL.revokeObjectURL(url)
    toast({ title: '申报清单已导出', description: `共 ${filtered.length} 条`, tone: 'success' })
  }

  const refresh = async () => {
    try {
      const rows = await getFilingsApi()
      rows.forEach((row) => updateFiling(row.id, row))
      toast({ title: '申报数据已更新', description: `同步 ${rows.length} 条任务`, tone: 'success' })
    } catch (error) {
      toast({ title: '更新失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const openTaxLink = (label: string) => {
    const links: Record<string, string> = {
      '电子税务局': 'https://etax.hebei.chinatax.gov.cn',
      '自然人电子税务局': 'https://etax.chinatax.gov.cn',
      '社保费管理客户端': 'https://etax.hebei.chinatax.gov.cn',
      '工商年报系统': 'https://www.gsxt.gov.cn',
    }
    window.open(links[label] || 'https://www.chinatax.gov.cn', '_blank', 'noopener,noreferrer')
  }

  const start = (id: string) => { setActive(id); setStep(0); setPrecheckIssues([]); setPrecheckPassed(null) }
  const runPrecheck = async () => {
    if (!task) return
    if (apiMode) {
      try {
        const result = await precheckFilingApi(task.id)
        setPrecheckIssues(result.issues)
        setPrecheckPassed(result.passed)
        setStep(1)
      } catch (error) {
        toast({ title: '预检失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    setPrecheckPassed(true)
    setStep(1)
  }
  const submit = async () => {
    if (!task) return
    if (apiMode) {
      try {
        const updated = await submitFilingApi(task.id)
        updateFiling(task.id, updated)
        setStep(3)
        toast({ title: '申报已提交', description: `${task.clientName} · 回执 ${updated.receiptNo || '已生成'}。`, tone: 'success' })
      } catch (error) {
        toast({ title: '提交申报失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    updateFiling(task.id, { status: '已申报', progress: 100 })
    setStep(3)
    toast({ title: '申报已提交', description: `${task.clientName} · ${task.taxTypes.join('、')} 已生成回执并归档。`, tone: 'success' })
  }
  return <div className="animate-fade-up">
    <PageHeader eyebrow="报税总览" title="报税总览" description="2026 年 11 月税款所属期；征期截止 12 月 15 日，还剩 10 天。" actions={<><button onClick={exportScreenshot} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Download className="h-4 w-4 text-brand-500" /> 下载申报截图</button><button onClick={() => setAiOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-xs font-medium text-white"><Sparkles className="h-4 w-4 text-brand-400" /> AI 预检</button></>} />
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-800"><div className="flex items-center gap-2"><CalendarCheck className="h-4 w-4" /><span>本月征期至 15 日，距征期结束 <b>10 天</b></span><StatusBadge tone="amber">征期内</StatusBadge></div><span className="text-amber-700">建议优先处理 1 户申报失败、3 户高额税款客户</span></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="全部申报" value={`${filed}/${filings.length}`} hint={`完成率 ${filings.length ? (filed / filings.length * 100).toFixed(1) : 0}%`} icon={<FileCheck2 className="h-5 w-5" />} tone="green" /><StatCard label="待确认" value={String(pendingConfirm)} hint="待确认 / 申报中" icon={<ClipboardCheck className="h-5 w-5" />} tone="amber" /><StatCard label="申报失败" value={String(failed)} hint="需要人工处理" icon={<AlertTriangle className="h-5 w-5" />} tone="red" /><StatCard label="预计税款" value={currency(totalAmount)} hint="当前任务合计" icon={<Landmark className="h-5 w-5" />} tone="blue" /></div>
    <Card className="mt-4"><div className="flex flex-col gap-3 border-b border-line px-4 pt-2 lg:flex-row lg:items-center lg:justify-between"><Tabs items={[{ key: 'all', label: '全部企业', badge: String(filings.length) }, { key: 'pending', label: '未申报 / 待确认', badge: String(filings.length - filed) }, { key: 'done', label: '已申报', badge: String(filed) }, { key: 'failed', label: '申报失败', badge: String(failed) }]} value={tab} onChange={setTab} className="border-b-0" /><div className="flex gap-2 pb-2"><SearchInput className="w-[220px]" value={query} onChange={setQuery} /><Select className="w-[110px]" value={period} onChange={(event) => setPeriod(event.target.value)}><option value="all">全部期间</option><option value="2026-11">2026-11</option><option value="2026-10">2026-10</option></Select><button onClick={refresh} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted"><RefreshCw className="h-3.5 w-3.5" /> 更新</button></div></div><div className="overflow-x-auto"><table className="w-full min-w-[1080px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业名称</th><th className="px-3 py-3">税种</th><th className="px-3 py-3">所属期</th><th className="px-3 py-3">申报状态</th><th className="px-3 py-3">进度</th><th className="px-3 py-3">预计税款</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">截止日</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{filtered.map((filing) => <tr key={filing.id} className="table-row-hover"><td className="px-4 py-3"><div className="font-medium text-ink">{filing.clientName}</div><div className="mt-0.5 text-[9px] text-muted">{filing.period} · {filing.assignee}</div></td><td className="px-3 py-3"><div className="flex flex-wrap gap-1">{filing.taxTypes.map((type) => <span key={type} className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-600">{type}</span>)}</div></td><td className="px-3 py-3 text-muted">{filing.period}</td><td className="px-3 py-3"><StatusBadge>{filing.status}</StatusBadge></td><td className="px-3 py-3"><div className="flex items-center gap-2"><ProgressBar value={filing.progress} className="w-16" tone={filing.status === '已申报' ? 'green' : filing.status === '申报失败' ? 'red' : 'brand'} /><span className="text-[9px] text-muted">{filing.progress}%</span></div></td><td className="px-3 py-3 font-medium text-ink">{currency(filing.amount)}</td><td className="px-3 py-3 text-muted">{filing.assignee}</td><td className="px-3 py-3 text-muted">{filing.dueDate}</td><td className="px-3 py-3"><button onClick={() => start(filing.id)} className="rounded-md bg-brand-50 px-2.5 py-1 text-[10px] font-medium text-brand-700 hover:bg-brand-100">智能申报</button></td></tr>)}</tbody></table></div></Card>
    <div className="mt-4 grid gap-4 xl:grid-cols-3"><Card><CardHeader title="税种分布" /><div className="space-y-3 p-5">{taxDistribution.map(([label, value]) => <div key={label}><div className="mb-1 flex justify-between text-[10px]"><span className="text-muted">{label}</span><span className="font-medium text-ink">{value} 个任务</span></div><ProgressBar value={filings.length ? Number(value) / filings.length * 100 : 0} /></div>)}</div></Card><Card><CardHeader title="高频跳转" action={<button onClick={() => navigate('/app/tax/quick-links')} className="text-[10px] text-brand-600">全部</button>} /><div className="grid grid-cols-2 gap-2 p-4">{['电子税务局', '自然人电子税务局', '社保费管理客户端', '工商年报系统'].map((label) => <button key={label} onClick={() => openTaxLink(label)} className="rounded-lg border border-line p-3 text-left text-[10px] font-medium text-ink hover:border-brand-200 hover:text-brand-600">{label}<ExternalLink className="mt-2 h-3 w-3 text-muted" /></button>)}</div></Card><Card><CardHeader title="申报风险提示" /><div className="space-y-2 p-5">{['今派教育申报表校验不通过', '扬川贸易税负率 0.8% 低于行业均值', '锦荣物流社保费少 2 人'].map((text, index) => <div key={text} className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[10px] leading-5 text-muted"><AlertTriangle className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${index === 0 ? 'text-red-500' : 'text-amber-500'}`} /> {text}</div>)}</div></Card></div>
    <Drawer open={Boolean(active)} onClose={() => setActive(null)} title="智能申报" description={task ? `${task.clientName} · ${task.taxTypes.join('、')} · ${task.period}` : ''} footer={task && task.status !== '已申报' ? <><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setActive(null)}>稍后处理</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={submit} disabled={step < 2}>确认申报</button></> : null}>
      {task && <div><div className="mb-5 flex items-center gap-1 text-[10px] text-muted">{['取数', 'AI 预检', '确认', '完成'].map((label, index) => <div key={label} className="flex items-center gap-1"><span className={`flex h-6 w-6 items-center justify-center rounded-full ${index <= step ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-500'}`}>{index < step ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}</span><span className={index <= step ? 'font-medium text-ink' : ''}>{label}</span>{index < 3 && <ChevronRight className="h-3 w-3" />}</div>)}</div><div className="rounded-xl border border-line p-4"><div className="flex items-center justify-between"><div><div className="text-xs font-semibold text-ink">申报数据概览</div><div className="mt-1 text-[10px] text-muted">数据来源：发票、凭证、工资表和税种参数</div></div><StatusBadge tone="green">已取数</StatusBadge></div><div className="mt-4 grid grid-cols-2 gap-3">{[['销项税额', currency(task.amount)], ['进项税额', currency(task.amount * 0.42)], ['应纳增值税', currency(task.amount * 0.58)], ['附加税费', currency(task.amount * 0.07)]].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3"><div className="text-[9px] text-muted">{label}</div><div className="mt-1 text-sm font-semibold text-ink">{value}</div></div>)}</div></div>{step >= 1 && <div className={`mt-3 rounded-xl border p-4 ${precheckPassed === false ? 'border-red-200 bg-red-50/60' : 'border-emerald-100 bg-emerald-50/60'}`}><div className={`flex items-center gap-2 text-xs font-semibold ${precheckPassed === false ? 'text-red-800' : 'text-emerald-800'}`}><ShieldCheck className="h-4 w-4" /> {precheckPassed === false ? `AI 预检发现 ${precheckIssues.length} 个问题` : 'AI 预检通过，未发现阻断项'}</div><div className={`mt-2 space-y-1.5 text-[10px] leading-5 ${precheckPassed === false ? 'text-red-700' : 'text-emerald-700'}`}>{precheckIssues.length > 0 ? precheckIssues.map((issue) => <div key={issue}>• {issue}</div>) : <><div>✓ 销项与开票数据一致</div><div>✓ 进项勾选状态正常</div><div>✓ 申报表逻辑关系校验通过</div></>}</div></div>}{step >= 2 && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-[10px] leading-5 text-amber-800"><div className="flex items-center gap-2 text-xs font-semibold"><AlertTriangle className="h-4 w-4" /> 人工确认</div><div className="mt-2">确认后将提交申报并生成回执，操作会写入审计日志。</div></div>}{step === 3 && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" /><div className="mt-2 text-xs font-semibold text-emerald-800">申报成功</div><div className="mt-1 text-[10px] text-emerald-700">回执号 {task.receiptNo || '已生成'} · 已归档到云档案</div><button onClick={() => navigate('/app/tax/archive')} className="mt-3 text-[10px] font-medium text-brand-600">查看申报档案 →</button></div>}<div className="mt-4 flex items-center gap-2"><button onClick={() => step === 0 ? runPrecheck() : setStep(Math.min(2, step + 1))} disabled={step >= 2 || precheckPassed === false} className="h-8 rounded-lg bg-brand-500 px-3 text-[10px] font-medium text-white disabled:opacity-50">{step === 0 ? '运行 AI 预检' : step === 1 ? '进入人工确认' : '等待确认'}</button><span className="text-[9px] text-muted">写操作需人工审批 · 全链路审计</span></div></div>}
    </Drawer>
  </div>
}

