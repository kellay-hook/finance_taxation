import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowRight, ArrowUpRight, BookOpen, CalendarCheck, CheckCircle2, ClipboardCheck, CreditCard, FilePlus2, FileText, Landmark, ReceiptText, ShieldAlert, Sparkles, Users, WalletCards } from 'lucide-react'
import { Card, CardHeader, PageHeader, ProgressBar, StatCard, StatusBadge } from '../components/ui'
import { getDashboardSummaryApi, getDashboardTrendApi, getKnowledgeApi, type DashboardSummaryApi, type DashboardTrendPointApi } from '../lib/api'
import { useAppStore } from '../store'
import { currency } from '../lib/format'

type KnowledgeItem = { id: string; title: string; source: string; version: string }

export function Dashboard() {
  const navigate = useNavigate()
  const { userName, setAiOpen, clients, filings, risks, receivables, invoices, contracts, accountSets, vouchers, toast } = useAppStore()
  const [summary, setSummary] = useState<DashboardSummaryApi | null>(null)
  const [trend, setTrend] = useState<DashboardTrendPointApi[]>([])
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([])

  useEffect(() => {
    let alive = true
    getDashboardSummaryApi().then((data) => { if (alive) setSummary(data) }).catch(() => {})
    getDashboardTrendApi().then((data) => { if (alive) setTrend(data) }).catch((error) => {
      if (alive) toast({ title: '经营趋势加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    })
    getKnowledgeApi().then((data) => { if (alive) setKnowledge(data) }).catch(() => {})
    return () => { alive = false }
  }, [toast])

  const pendingFilings = filings.filter((task) => task.status !== '已申报')
  const openRisks = risks.filter((risk) => risk.status !== '已关闭' && risk.status !== '已忽略')
  const highRisks = openRisks.filter((risk) => risk.level === '高')
  const totalOutstanding = summary?.outstanding ?? receivables.reduce((sum, item) => sum + Math.max(0, item.amount - item.received), 0)
  const monthlyFee = summary?.monthlyFee ?? clients.reduce((sum, client) => sum + Number(client.monthlyFee || 0), 0)
  const filedCount = filings.length - pendingFilings.length
  const completion = filings.length ? (filedCount / filings.length) * 100 : 0
  const pendingConfirm = filings.filter((task) => task.status === '待确认' || task.status === '申报中')
  const failedFilings = filings.filter((task) => task.status === '申报失败')
  const riskDistribution = [
    { name: '高', value: openRisks.filter((risk) => risk.level === '高').length, color: '#ef4444' },
    { name: '中', value: openRisks.filter((risk) => risk.level === '中').length, color: '#f59e0b' },
    { name: '低', value: openRisks.filter((risk) => risk.level !== '高' && risk.level !== '中').length, color: '#94a3b8' },
  ]
  const tasks = [
    ...failedFilings.slice(0, 2).map((task) => ({ id: `f-${task.id}`, title: `${task.clientName}申报失败，需要处理`, clientName: task.clientName, owner: task.assignee, due: task.dueDate, priority: '高', type: '报税', path: '/app/tax/overview' })),
    ...pendingFilings.slice(0, 3).map((task) => ({ id: `f-${task.id}`, title: `${task.clientName} ${task.taxTypes.join('、')}待申报`, clientName: task.clientName, owner: task.assignee, due: task.dueDate, priority: task.status === '待确认' ? '中' : '高', type: '报税', path: '/app/tax/overview' })),
    ...openRisks.slice(0, 2).map((risk) => ({ id: `r-${risk.id}`, title: risk.type, clientName: risk.clientName, owner: risk.owner, due: risk.createdAt.slice(0, 10), priority: risk.level === '高' ? '高' : '中', type: '风控', path: '/app/risk' })),
  ].slice(0, 5)
  const topRisk = highRisks[0] || openRisks[0]
  const topContract = contracts.slice().sort((a, b) => a.renewDays - b.renewDays)[0]

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="2026年12月5日 · 星期五" title={`早上好，${userName}`} description={`当前有 ${clients.length} 户客户、${pendingFilings.length} 个申报任务和 ${openRisks.length} 条未关闭风险需要关注。`} actions={<><button onClick={() => navigate('/app/tax/overview')} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink hover:border-brand-300"><CalendarCheck className="h-4 w-4 text-brand-500" /> 查看征期日历</button><button onClick={() => setAiOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-xs font-medium text-white hover:bg-slate-800"><Sparkles className="h-4 w-4 text-brand-400" /> 问 AI 助手</button></>} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="服务客户" value={String(clients.length)} hint="当前租户数据库" trend={`${clients.filter((client) => client.status === '服务中').length} 户服务中`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="月度服务费" value={currency(monthlyFee, 0)} hint="客户合同月费合计" icon={<WalletCards className="h-5 w-5" />} tone="green" />
        <StatCard label="待申报" value={String(pendingFilings.length)} hint={`${failedFilings.length} 个失败，${pendingConfirm.length} 个待确认`} icon={<Landmark className="h-5 w-5" />} tone="blue" />
        <StatCard label="待处理风险" value={String(openRisks.length)} hint={`其中高风险 ${highRisks.length} 条`} icon={<ShieldAlert className="h-5 w-5" />} tone="red" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardHeader title="收入与客户增长" description="近 12 个月，单位：元" action={<div className="flex items-center gap-3 text-[10px] text-muted"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-brand-500" /> 销项开票</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-300" /> 收款</span></div>} />
          <div className="h-[278px] px-4 pb-3 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 5, right: 10, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f97316" stopOpacity={0.24} /><stop offset="100%" stopColor="#f97316" stopOpacity={0.02} /></linearGradient>
                  <linearGradient id="collection" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#94a3b8" stopOpacity={0.18} /><stop offset="100%" stopColor="#94a3b8" stopOpacity={0.02} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#8b95a5' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#8b95a5' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e6e9ef', fontSize: 11, boxShadow: '0 8px 24px rgba(16,24,40,.08)' }} formatter={(value: number) => [currency(value), '']} />
                <Area type="monotone" dataKey="collection" stroke="#94a3b8" strokeWidth={1.5} fill="url(#collection)" name="收款" />
                <Area type="monotone" dataKey="revenue" stroke="#f97316" strokeWidth={2.5} fill="url(#revenue)" name="销项开票" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="征期冲刺" description="按当前申报任务实时计算" action={<StatusBadge tone={failedFilings.length > 0 ? 'red' : 'amber'}>{failedFilings.length > 0 ? '有异常' : '正常'}</StatusBadge>} />
          <div className="p-5">
            <div className="flex items-end justify-between"><div><div className="text-3xl font-semibold tracking-tight text-ink">{filedCount}<span className="ml-1 text-xs font-normal text-muted">/ {filings.length} 户</span></div><div className="mt-1 text-[11px] text-muted">已申报客户</div></div><div className="text-right"><div className="text-lg font-semibold text-brand-600">{completion.toFixed(1)}%</div><div className="text-[10px] text-muted">完成率</div></div></div>
            <ProgressBar value={completion} className="mt-3" />
            <div className="mt-5 h-[116px]">
              <ResponsiveContainer width="100%" height="100%"><AreaChart data={trend.length ? trend.slice(-6) : [{ month: '暂无数据', revenue: 0, collection: 0 }]} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}><defs><linearGradient id="declared" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f97316" stopOpacity={0.28} /><stop offset="100%" stopColor="#f97316" stopOpacity={0.02} /></linearGradient></defs><XAxis dataKey="month" hide /><YAxis hide /><Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e6e9ef', fontSize: 10 }} /><Area type="monotone" dataKey="revenue" stroke="#f97316" strokeWidth={2} fill="url(#declared)" /></AreaChart></ResponsiveContainer>
            </div>
            <div className="mt-3 space-y-2">
              <button onClick={() => navigate('/app/tax/overview')} className="flex w-full items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-left text-[11px] hover:bg-slate-100"><span className="text-muted">待确认 / 申报中</span><span className="font-semibold text-ink">{pendingConfirm.length} 户</span></button>
              <button onClick={() => navigate('/app/tax/missed')} className="flex w-full items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-left text-[11px] hover:bg-red-100"><span className="text-red-600">申报失败 / 异常</span><span className="font-semibold text-red-600">{failedFilings.length} 户</span></button>
              <button onClick={() => navigate('/app/tax/batch')} className="flex w-full items-center justify-center gap-1 rounded-lg border border-line px-3 py-2 text-[11px] font-medium text-ink hover:border-brand-300 hover:text-brand-600">进入批量申报 <ArrowRight className="h-3 w-3" /></button>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="今日待办" description="来自申报任务与风险事件" action={<Link to="/app/dashboard/tasks" className="text-[11px] font-medium text-brand-600 hover:underline">全部待办 <ArrowRight className="inline h-3 w-3" /></Link>} />
          <div className="divide-y divide-line">
            {tasks.map((task) => (
              <div key={task.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50/60">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${task.priority === '高' ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600'}`}><ClipboardCheck className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1"><div className="truncate text-xs font-medium text-ink">{task.title}</div><div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted"><span>{task.clientName}</span><span>·</span><span>{task.owner}</span><span>·</span><span>{task.due}</span></div></div>
                <StatusBadge tone={task.priority === '高' ? 'red' : 'amber'}>{task.priority}</StatusBadge>
                <button onClick={() => navigate(task.path)} className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-brand-600"><ArrowUpRight className="h-3.5 w-3.5" /></button>
              </div>
            ))}
            {tasks.length === 0 && <div className="px-5 py-10 text-center text-xs text-muted">当前没有待办任务。</div>}
          </div>
        </Card>

        <Card>
          <CardHeader title="AI 经营洞察" description="基于当前客户、申报与风险数据" action={<Sparkles className="h-4 w-4 text-brand-500" />} />
          <div className="space-y-3 p-5">
            <button onClick={() => setAiOpen(true)} className="w-full rounded-xl border border-brand-100 bg-brand-50/60 p-3 text-left transition hover:border-brand-200">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-brand-700"><Sparkles className="h-3.5 w-3.5" /> {topRisk ? `${topRisk.clientName}：${topRisk.type}` : '当前没有高风险事项'}</div>
              <p className="mt-1.5 text-[10px] leading-5 text-muted">{topRisk ? topRisk.description : '系统会持续扫描客户、发票、申报与收费数据，发现异常后在这里提示。'}</p>
              <div className="mt-2 text-[10px] font-medium text-brand-600">让 AI 生成处理建议 →</div>
            </button>
            <div className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-ink"><AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> 收费风险</div>
              <p className="mt-1.5 text-[10px] leading-5 text-muted">当前应收未收 {currency(totalOutstanding)}；{receivables.filter((item) => item.status === '已逾期').length} 笔已逾期。</p>
              <button onClick={() => navigate('/app/fees')} className="mt-2 text-[10px] font-medium text-brand-600">去处理收费 →</button>
            </div>
            <div className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-ink"><FileText className="h-3.5 w-3.5 text-blue-500" /> 合同续签</div>
              <p className="mt-1.5 text-[10px] leading-5 text-muted">{topContract ? `${topContract.clientName} 的合同在 ${topContract.renewDays} 天后到期。` : '当前没有需要续签的合同。'}</p>
              <button onClick={() => navigate('/app/contracts/renewals')} className="mt-2 text-[10px] font-medium text-brand-600">查看续签计划 →</button>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <Card>
          <CardHeader title="风险分布" description="当前未关闭风险事件" action={<Link to="/app/risk" className="text-[11px] font-medium text-brand-600">查看全部</Link>} />
          <div className="flex items-center gap-4 p-5">
            <div className="h-[132px] w-[132px] shrink-0">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={riskDistribution} dataKey="value" innerRadius={38} outerRadius={58} paddingAngle={3} stroke="none">{riskDistribution.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e6e9ef', fontSize: 10 }} /></PieChart></ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2.5">
              {riskDistribution.map((item) => <div key={item.name} className="flex items-center justify-between text-[11px]"><span className="flex items-center gap-2 text-muted"><span className="h-2 w-2 rounded-full" style={{ background: item.color }} /> {item.name}风险</span><span className="font-semibold text-ink">{item.value} 条</span></div>)}
              <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-[10px] leading-5 text-muted">高风险事件 {highRisks.length} 条，{topRisk ? `优先处理 ${topRisk.clientName}。` : '当前无高风险事件。'}</div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="快捷入口" description="高频操作，一键直达" />
          <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4">
            {[
              { label: '去开票', icon: ReceiptText, path: '/app/invoices/issue', tone: 'bg-brand-50 text-brand-600' },
              { label: '快速勾选', icon: ClipboardCheck, path: '/app/invoices/input', tone: 'bg-emerald-50 text-emerald-600' },
              { label: '进账套', icon: BookOpen, path: '/app/bookkeeping', tone: 'bg-blue-50 text-blue-600' },
              { label: '去申报', icon: Landmark, path: '/app/tax/overview', tone: 'bg-violet-50 text-violet-600' },
              { label: '新增企业', icon: Users, path: '/app/clients', tone: 'bg-orange-50 text-orange-600' },
              { label: '新增合同', icon: FilePlus2, path: '/app/contracts', tone: 'bg-pink-50 text-pink-600' },
              { label: '登记收款', icon: CreditCard, path: '/app/fees', tone: 'bg-teal-50 text-teal-600' },
              { label: 'AI 助手', icon: Sparkles, path: 'ai', tone: 'bg-indigo-50 text-indigo-600' },
            ].map((item) => (
              <button key={item.label} onClick={() => item.path === 'ai' ? setAiOpen(true) : navigate(item.path)} className="group rounded-xl border border-line bg-white p-3 text-left transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card">
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.tone}`}><item.icon className="h-4 w-4" /></div>
                <div className="mt-2 text-[11px] font-medium text-ink">{item.label}</div>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader title="财税政策与知识库" description="来自后端知识库，可直接用于 AI 问答" action={<Link to="/app/content" className="text-[11px] font-medium text-brand-600">更多内容</Link>} />
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            {knowledge.slice(0, 4).map((item) => (
              <button key={item.id} onClick={() => navigate('/app/content')} className="rounded-xl border border-line p-3 text-left transition hover:border-brand-200 hover:bg-brand-50/20">
                <div className="flex items-center justify-between"><StatusBadge tone="blue">政策</StatusBadge><span className="text-[9px] text-muted">{item.version}</span></div>
                <div className="mt-2 line-clamp-2 text-xs font-medium leading-5 text-ink">{item.title}</div>
                <div className="mt-1 text-[9px] text-muted">{item.source}</div>
              </button>
            ))}
            {knowledge.length === 0 && <div className="col-span-2 py-8 text-center text-xs text-muted">知识库还没有内容。</div>}
          </div>
        </Card>
        <Card>
          <CardHeader title="经营数据健康度" description="来自当前账套与凭证" action={<CheckCircle2 className="h-4 w-4 text-emerald-500" />} />
          <div className="grid grid-cols-2 gap-3 p-4">
            <div className="rounded-xl bg-gradient-to-br from-brand-50 to-orange-50 p-4"><div className="text-[10px] text-muted">账套</div><div className="mt-2 text-2xl font-semibold text-brand-600">{accountSets.length}</div><div className="mt-1 text-[9px] text-muted">当前租户</div></div>
            <div className="rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 p-4"><div className="text-[10px] text-muted">凭证</div><div className="mt-2 text-2xl font-semibold text-emerald-600">{vouchers.length}</div><div className="mt-1 text-[9px] text-muted">已加载凭证</div></div>
            <button onClick={() => navigate('/app/bookkeeping/reports')} className="col-span-2 flex items-center justify-between rounded-xl border border-line p-3 text-left hover:border-brand-200"><div><div className="text-[11px] font-medium text-ink">财务报表</div><div className="mt-1 text-[9px] text-muted">试算平衡、利润表、资产负债表</div><ProgressBar value={completion} className="mt-2 w-40" /></div><ArrowRight className="h-4 w-4 text-muted" /></button>
          </div>
        </Card>
      </div>
    </div>
  )
}
