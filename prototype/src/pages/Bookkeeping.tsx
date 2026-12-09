import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowRight, BarChart3, BookOpen, Boxes, CheckCircle2, ClipboardCheck, Coins, FileSpreadsheet, FileText, Landmark, LockKeyhole, Plus, RefreshCw, ShieldCheck, Upload, WalletCards, Wand2 } from 'lucide-react'
import { Card, CardHeader, EmptyState, Input, Modal, PageHeader, ProgressBar, SearchInput, Select, StatCard, StatusBadge, Tabs, Textarea, Toggle } from '../components/ui'
import { batchCloseAccountSetsApi, calculatePayrollApi, closeAccountSetApi, createAccountSetApi, createFixedAssetApi, createVoucherApi, depreciateAssetsApi, disposeFixedAssetApi, getAccountSetsApi, getBalanceSheetApi, getCashFlowApi, getDashboardTrendApi, getFixedAssetsApi, getIncomeStatementApi, getPayrollRunsApi, getTrialBalanceApi, postPayrollApi, postVoucherApi, reviewVoucherApi, reverseVoucherApi, commitMigrationApi, createMigrationApi, getMigrationsApi } from '../lib/api'
import type { BalanceSheetApi, CashFlowApi, DashboardTrendPointApi } from '../lib/api'
import { useAppStore } from '../store'
import { SettingsForm } from '../components/SettingsForm'
import type { MigrationBatchApi } from '../lib/api'
import { currency } from '../lib/format'
import type { FixedAsset, PayrollRun, Voucher, VoucherLine } from '../types'

export function Bookkeeping() {
  const navigate = useNavigate()
  const { accountSets, clients, addAccountSet, updateAccountSet, setAccountSets, apiMode, toast } = useAppStore()
  const [tab, setTab] = useState('all')
  const [busy, setBusy] = useState(false)
  const period = '2026-11'
  const clientTypes = new Map(clients.map((client) => [client.id, client.taxpayerType]))
  const filtered = accountSets.filter((item) => tab === 'all' || (tab === 'general' && clientTypes.get(item.clientId) === '一般纳税人') || (tab === 'small' && clientTypes.get(item.clientId) === '小规模纳税人'))
  const inProgress = accountSets.filter((item) => item.status !== '已结账').length
  const closed = accountSets.filter((item) => item.status === '已结账').length
  const voucherCount = accountSets.reduce((sum, item) => sum + item.voucherCount, 0)
  const refresh = () => {
    if (!apiMode) return Promise.resolve()
    return getAccountSetsApi().then(setAccountSets)
  }
  const batchCreate = async () => {
    if (!apiMode) return
    const existing = new Set(accountSets.map((item) => item.clientId))
    const missing = clients.filter((client) => !existing.has(client.id))
    if (missing.length === 0) { toast({ title: '所有客户都已建账', tone: 'info' }); return }
    setBusy(true)
    let created = 0
    const failed: string[] = []
    for (const client of missing) {
      try {
        const row = await createAccountSetApi({ clientId: client.id, standard: '小企业会计准则', period, accountant: client.advisor || '张敏' })
        addAccountSet(row)
        created += 1
      } catch (error) {
        failed.push(`${client.name}：${error instanceof Error ? error.message : '创建失败'}`)
      }
    }
    setBusy(false)
    toast({ title: `批量建账完成 ${created} 户`, description: failed[0] || '已生成账套', tone: failed.length ? 'warning' : 'success' })
  }
  const batchClose = async () => {
    if (!apiMode) return
    const ids = accountSets.filter((item) => item.status !== '已结账').map((item) => item.id)
    if (ids.length === 0) { toast({ title: '没有需要结账的账套', tone: 'info' }); return }
    setBusy(true)
    try {
      const result = await batchCloseAccountSetsApi(ids)
      await refresh()
      toast({ title: `批量结账完成 ${result.closed} 套`, description: result.failed[0]?.reason, tone: result.failed.length ? 'warning' : 'success' })
    } catch (error) {
      toast({ title: '批量结账失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }
  const closeOne = async (id: string) => {
    try {
      const updated = await closeAccountSetApi(id)
      updateAccountSet(id, updated)
      toast({ title: '账套已结账', description: updated.clientName, tone: 'success' })
    } catch (error) {
      toast({ title: '结账失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="记账" title="记账概览" description="管理账套、凭证进度、结账状态和会计分工，支持批量建账与结账。" actions={<><button onClick={batchClose} disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink disabled:opacity-50"><RefreshCw className="h-4 w-4 text-brand-500" /> {busy ? '处理中…' : '批量结账'}</button><button onClick={batchCreate} disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white disabled:opacity-50"><BookOpen className="h-4 w-4" /> 批量建账</button></>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="账套总数" value={String(accountSets.length)} hint="小企业会计准则" icon={<BookOpen className="h-5 w-5" />} /><StatCard label="本期进行中" value={String(inProgress)} hint={`凭证数 ${voucherCount} 张`} icon={<FileText className="h-5 w-5" />} tone="blue" /><StatCard label="已结账" value={String(closed)} hint={`结账率 ${accountSets.length ? (closed / accountSets.length * 100).toFixed(1) : 0}%`} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="待处理异常" value="0" hint="结账前检查未过账凭证" icon={<AlertTriangle className="h-5 w-5" />} tone="red" /></div><Card className="mt-4"><div className="flex flex-col gap-3 border-b border-line px-4 pt-2 lg:flex-row lg:items-center lg:justify-between"><Tabs items={[{ key: 'all', label: '全部企业', badge: String(accountSets.length) }, { key: 'general', label: '一般纳税人', badge: String(accountSets.filter((item) => clientTypes.get(item.clientId) === '一般纳税人').length) }, { key: 'small', label: '小规模纳税人', badge: String(accountSets.filter((item) => clientTypes.get(item.clientId) === '小规模纳税人').length) }]} value={tab} onChange={setTab} className="border-b-0" /><div className="flex gap-2 pb-2"><SearchInput className="w-[230px]" /><Select className="w-[110px]" value={period}><option>2026-11</option></Select></div></div><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">企业名称</th><th className="px-3 py-3">会计准则</th><th className="px-3 py-3">当前账期</th><th className="px-3 py-3">凭证数</th><th className="px-3 py-3">记账状态</th><th className="px-3 py-3">会计</th><th className="px-3 py-3">最近结账</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{filtered.map((set) => <tr key={set.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{set.clientName}</td><td className="px-3 py-3 text-muted">{set.standard}</td><td className="px-3 py-3 text-muted">{set.period}</td><td className="px-3 py-3"><span className="font-medium text-ink">{set.voucherCount}</span> 张</td><td className="px-3 py-3"><StatusBadge tone={set.status === '已结账' ? 'green' : 'amber'}>{set.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{set.accountant}</td><td className="px-3 py-3 text-muted">{set.lastClose}</td><td className="px-3 py-3"><button onClick={() => navigate('/app/bookkeeping/vouchers')} className="rounded-md bg-brand-50 px-2.5 py-1 text-[10px] font-medium text-brand-700 hover:bg-brand-100">进入账套</button>{set.status !== '已结账' && <button onClick={() => closeOne(set.id)} className="ml-2 text-[10px] font-medium text-emerald-600">结账</button>}</td></tr>)}</tbody></table></div>{filtered.length === 0 && <EmptyState icon={<BookOpen className="h-5 w-5" />} title="暂无账套" description="点击批量建账为当前客户创建账套。" />}</Card></div>
}

export function Vouchers() {
  const { vouchers, accountSets, addVoucher, updateVoucher, setAccountSets, apiMode, toast, setAiOpen } = useAppStore()
  const accountSetId = accountSets.find((item) => item.status !== '已结账')?.id || accountSets[0]?.id || ''
  const [activeId, setActiveId] = useState('v3')
  const [open, setOpen] = useState(false)
  const [lines, setLines] = useState<VoucherLine[]>([{ account: '', summary: '', debit: 0, credit: 0 }, { account: '', summary: '', debit: 0, credit: 0 }])
  const active = vouchers.find((item) => item.id === activeId) || vouchers[0] || { id: '', no: '暂无凭证', date: '', summary: '当前账套还没有凭证', lines: [] as VoucherLine[], status: '草稿' as const, amount: 0, creator: '', reviewer: '' }
  const debit = lines.reduce((sum, line) => sum + Number(line.debit || 0), 0)
  const credit = lines.reduce((sum, line) => sum + Number(line.credit || 0), 0)
  const balanced = debit === credit && debit > 0
  const updateLine = (index: number, patch: Partial<VoucherLine>) => setLines((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line))
  const saveVoucher = async () => {
    if (!balanced) { toast({ title: '借贷不平衡', description: `借方 ${currency(debit)}，贷方 ${currency(credit)}。`, tone: 'warning' }); return }
    let targetAccountSetId = accountSetId
    if (!targetAccountSetId && apiMode) {
      const sets = await getAccountSetsApi()
      setAccountSets(sets)
      targetAccountSetId = sets.find((item) => item.status !== '已结账')?.id || sets[0]?.id || ''
    }
    if (!targetAccountSetId) { toast({ title: '请先创建账套', description: '记账概览中可以批量建账。', tone: 'warning' }); return }
    if (apiMode) {
      try {
        const created = await createVoucherApi(targetAccountSetId, { date: '2026-12-05', summary: lines[0]?.summary || '新增凭证', lines, creator: '张敏' })
        addVoucher(created)
        setOpen(false); setActiveId(created.id); setLines([{ account: '', summary: '', debit: 0, credit: 0 }, { account: '', summary: '', debit: 0, credit: 0 }])
        toast({ title: '凭证已保存并提交审核（API）', description: `${created.no} · 借贷平衡。`, tone: 'success' })
      } catch (error) {
        toast({ title: '保存凭证失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    const voucher: Voucher = { id: `v${Date.now()}`, no: `记-00${vouchers.length + 12}`, date: '2026-12-05', summary: lines[0]?.summary || '新增凭证', lines, status: '待审核', amount: debit, creator: '张敏' }
    addVoucher(voucher)
    setOpen(false); setActiveId(voucher.id); setLines([{ account: '', summary: '', debit: 0, credit: 0 }, { account: '', summary: '', debit: 0, credit: 0 }])
    toast({ title: '凭证已保存并提交审核', description: `${voucher.no} · 借贷平衡。`, tone: 'success' })
  }
  const post = async (voucher: Voucher) => {
    if (apiMode) {
      try {
        if (voucher.status === '待审核') await reviewVoucherApi(voucher.id)
        const posted = await postVoucherApi(voucher.id)
        updateVoucher(voucher.id, posted)
        toast({ title: '凭证已过账（API）', description: '已写入总账，后续修改需红冲。', tone: 'success' })
      } catch (error) {
        toast({ title: '过账失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    updateVoucher(voucher.id, { status: '已过账', reviewer: '王磊' })
    toast({ title: '凭证已过账', description: '已写入总账，后续修改需红冲。', tone: 'success' })
  }
  const reverse = async (voucher: Voucher) => {
    if (!apiMode) { toast({ title: '未连接后端服务', tone: 'error' }); return }
    try {
      const created = await reverseVoucherApi(voucher.id)
      addVoucher(created)
      updateVoucher(voucher.id, { status: '已红冲' })
      setActiveId(created.id)
      toast({ title: '红冲凭证已生成', description: `${voucher.no} 已红冲，生成 ${created.no}`, tone: 'success' })
    } catch (error) {
      toast({ title: '红冲失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="凭证管理" title="凭证与总账" description="凭证录入、AI 草稿、审核、过账与红冲；已过账凭证不可直接修改。" actions={<><button onClick={() => setAiOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Wand2 className="h-4 w-4 text-brand-500" /> AI 生成凭证</button><button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Plus className="h-4 w-4" /> 新增凭证</button></>} /><div className="grid gap-4 xl:grid-cols-[360px_1fr]"><Card><CardHeader title="凭证列表" description="河北恒锦科技有限公司 · 2026-11" action={<span className="text-[10px] text-muted">{vouchers.length} 张</span>} /><div className="max-h-[620px] divide-y divide-line overflow-y-auto">{vouchers.map((voucher) => <button key={voucher.id} onClick={() => setActiveId(voucher.id)} className={`w-full px-4 py-3 text-left transition ${activeId === voucher.id ? 'bg-brand-50/70' : 'hover:bg-slate-50'}`}><div className="flex items-center justify-between"><span className="text-[11px] font-semibold text-ink">{voucher.no}</span><StatusBadge>{voucher.status}</StatusBadge></div><div className="mt-1 truncate text-[10px] text-muted">{voucher.summary}</div><div className="mt-1 flex items-center justify-between text-[9px] text-muted"><span>{voucher.date} · {voucher.creator}</span><span className="font-medium text-ink">{currency(voucher.amount)}</span></div></button>)}</div></Card><Card><CardHeader title={`${active.no} · ${active.summary}`} description={`${active.date} · 制单 ${active.creator} · 审核 ${active.reviewer || '待审核'}`} action={<StatusBadge>{active.status}</StatusBadge>} /><div className="p-5"><div className="overflow-hidden rounded-xl border border-line"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-2.5">摘要</th><th className="px-4 py-2.5">会计科目</th><th className="px-4 py-2.5 text-right">借方</th><th className="px-4 py-2.5 text-right">贷方</th></tr></thead><tbody className="divide-y divide-line">{active.lines.map((line, index) => <tr key={index}><td className="px-4 py-3 text-muted">{line.summary}</td><td className="px-4 py-3 font-medium text-ink">{line.account}</td><td className="px-4 py-3 text-right font-medium text-ink">{line.debit ? currency(line.debit) : '—'}</td><td className="px-4 py-3 text-right font-medium text-ink">{line.credit ? currency(line.credit) : '—'}</td></tr>)}</tbody><tfoot className="bg-slate-50"><tr><td colSpan={2} className="px-4 py-3 text-[10px] font-semibold text-ink">合计</td><td className="px-4 py-3 text-right text-xs font-semibold text-ink">{currency(active.amount)}</td><td className="px-4 py-3 text-right text-xs font-semibold text-ink">{currency(active.amount)}</td></tr></tfoot></table></div><div className="mt-4 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 text-[10px] text-muted"><ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> 借贷平衡 · 已生成审计事件</div><div className="flex gap-2">{active.status === '待审核' && <button onClick={() => post(active)} className="h-8 rounded-lg bg-brand-500 px-3 text-[10px] font-medium text-white">审核并过账</button>}{active.status === '已审核' && <button onClick={() => post(active)} className="h-8 rounded-lg bg-brand-500 px-3 text-[10px] font-medium text-white">过账</button>}{active.status === '已过账' && <button onClick={() => reverse(active)} className="h-8 rounded-lg border border-line px-3 text-[10px] text-muted">红冲</button>}<button onClick={() => window.print()} className="h-8 rounded-lg border border-line px-3 text-[10px] text-muted">打印</button></div></div></div><div className="border-t border-line bg-slate-50/60 px-5 py-3 text-[10px] text-muted">凭证状态：草稿 → 待审核 → 已审核 → 已过账。过账后仅允许红冲，不允许直接修改；期间结账后禁止新增凭证。</div></Card></div>
    <Modal open={open} onClose={() => setOpen(false)} title="新增凭证" description="输入借贷分录，系统实时校验借贷平衡。" width="max-w-3xl" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={saveVoucher}>保存并提交审核</button></>}><div className="space-y-3"><div className="grid gap-3 sm:grid-cols-3"><div><label className="mb-1 block text-[11px] text-muted">凭证日期</label><Input type="date" value="2026-12-05" /></div><div><label className="mb-1 block text-[11px] text-muted">凭证字号</label><Input value="记-0017" readOnly className="bg-slate-50" /></div><div><label className="mb-1 block text-[11px] text-muted">附件张数</label><Input value="1" /></div></div>{lines.map((line, index) => <div key={index} className="space-y-2 rounded-xl border border-line p-3"><div className="grid gap-2 sm:grid-cols-[1.1fr_1.4fr_120px_120px_32px]"><Input placeholder="摘要" value={line.summary} onChange={(event) => updateLine(index, { summary: event.target.value })} /><Input placeholder="会计科目，如 6602 管理费用-工资" value={line.account} onChange={(event) => updateLine(index, { account: event.target.value })} /><Input type="number" placeholder="借方" value={line.debit || ''} onChange={(event) => updateLine(index, { debit: Number(event.target.value), credit: 0 })} /><Input type="number" placeholder="贷方" value={line.credit || ''} onChange={(event) => updateLine(index, { credit: Number(event.target.value), debit: 0 })} /><button onClick={() => setLines((current) => current.filter((_, i) => i !== index))} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500">×</button></div><div className="grid gap-2 sm:grid-cols-2"><Select value={line.auxType || ''} onChange={(event) => updateLine(index, { auxType: event.target.value })}><option value="">辅助核算类型（可选）</option><option>客户</option><option>供应商</option><option>员工</option><option>项目</option><option>部门</option></Select><Input placeholder="辅助核算对象名称" value={line.auxName || ''} onChange={(event) => updateLine(index, { auxName: event.target.value })} /></div></div>)}<button onClick={() => setLines((current) => [...current, { account: '', summary: '', debit: 0, credit: 0 }])} className="inline-flex h-8 items-center gap-1 rounded-lg border border-dashed border-line px-3 text-[10px] text-muted"><Plus className="h-3 w-3" /> 添加分录</button><div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-xs"><span className="text-muted">借方合计 <b className="text-ink">{currency(debit)}</b> · 贷方合计 <b className="text-ink">{currency(credit)}</b></span><StatusBadge tone={balanced ? 'green' : 'red'}>{balanced ? '借贷平衡' : '借贷不平衡'}</StatusBadge></div><div className="rounded-xl border border-brand-100 bg-brand-50/50 p-3 text-[10px] leading-5 text-brand-800"><ShieldCheck className="mr-1 inline h-3 w-3" /> 保存后进入待审核；审核通过后才能过账。AI 生成的凭证同样需要人工审核。</div></div></Modal></div>
}

export function Reports() {
  const { apiMode, toast } = useAppStore()
  const [tab, setTab] = useState('balance')
  const [trial, setTrial] = useState<{ rows: { account: string; debit: number; credit: number; balance: number }[]; debitTotal: number; creditTotal: number; balanced: boolean } | null>(null)
  const [income, setIncome] = useState<{ revenue: number; expense: number; profit: number; rows: { account: string; type: string; amount: number }[] } | null>(null)
  const [balanceSheet, setBalanceSheet] = useState<BalanceSheetApi | null>(null)
  const [cashFlow, setCashFlow] = useState<CashFlowApi | null>(null)
  const [trend, setTrend] = useState<DashboardTrendPointApi[]>([])
  const [busy, setBusy] = useState(false)

  const loadTrial = () => {
    if (!apiMode) return
    setBusy(true)
    getTrialBalanceApi('as1').then(setTrial).catch((error) => toast({ title: '试算平衡加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })).finally(() => setBusy(false))
  }
  const loadIncome = () => {
    if (!apiMode) return
    setBusy(true)
    getIncomeStatementApi('as1').then(setIncome).catch((error) => toast({ title: '利润表加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })).finally(() => setBusy(false))
  }
  const loadBalanceSheet = () => {
    if (!apiMode) return
    setBusy(true)
    getBalanceSheetApi('as1').then(setBalanceSheet).catch((error) => toast({ title: '资产负债表加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })).finally(() => setBusy(false))
  }
  const loadCashFlow = () => {
    if (!apiMode) return
    setBusy(true)
    getCashFlowApi('as1').then(setCashFlow).catch((error) => toast({ title: '现金流量表加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })).finally(() => setBusy(false))
  }
  useEffect(() => {
    if (!apiMode) return
    getDashboardTrendApi().then(setTrend).catch(() => setTrend([]))
  }, [apiMode])
  useEffect(() => {
    if (!apiMode) return
    if (tab === 'balance' && !trial) loadTrial()
    if (tab === 'income' && !income) loadIncome()
    if (tab === 'balance-sheet' && !balanceSheet) loadBalanceSheet()
    if (tab === 'cash' && !cashFlow) loadCashFlow()
  }, [tab, apiMode])

  const revenue = income?.revenue ?? 0
  const profit = income?.profit ?? 0
  return <div className="animate-fade-up"><PageHeader eyebrow="财务报表" title="财务报表" description="河北恒锦科技有限公司 · 2026 年 11 月 · 小企业会计准则" actions={<><button onClick={() => { loadTrial(); loadIncome(); loadBalanceSheet(); loadCashFlow() }} disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink disabled:opacity-50"><RefreshCw className="h-4 w-4 text-brand-500" /> {busy ? '刷新中…' : '刷新数据'}</button><button onClick={() => window.print()} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><FileText className="h-4 w-4" /> 打印 / PDF</button></>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="资产总计" value={currency(balanceSheet?.assets ?? 0, 0)} hint="来自已过账凭证" icon={<BarChart3 className="h-5 w-5" />} /><StatCard label="负债合计" value={currency(balanceSheet?.liabilities ?? 0, 0)} hint="来自已过账凭证" icon={<Landmark className="h-5 w-5" />} tone="blue" /><StatCard label="营业收入" value={currency(revenue, 0)} hint="来自已过账凭证" icon={<Coins className="h-5 w-5" />} tone="green" /><StatCard label="净利润" value={currency(profit, 0)} hint="收入 - 费用" icon={<CheckCircle2 className="h-5 w-5" />} tone="violet" /></div><Card className="mt-4"><Tabs items={[{ key: 'balance', label: '试算平衡' }, { key: 'income', label: '利润表' }, { key: 'balance-sheet', label: '资产负债表' }, { key: 'cash', label: '现金流量表' }]} value={tab} onChange={setTab} className="px-5" /><div className="p-5">{tab === 'balance' && (trial ? <div><div className="mb-3 flex items-center justify-between text-[10px] text-muted"><span>数据来源：已过账凭证</span><StatusBadge tone={trial.balanced ? 'green' : 'red'}>{trial.balanced ? '借贷平衡' : '借贷不平衡'}</StatusBadge></div><div className="overflow-hidden rounded-xl border border-line"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-2.5">科目</th><th className="px-4 py-2.5 text-right">借方发生额</th><th className="px-4 py-2.5 text-right">贷方发生额</th><th className="px-4 py-2.5 text-right">余额</th></tr></thead><tbody className="divide-y divide-line">{trial.rows.map((row) => <tr key={row.account}><td className="px-4 py-2.5 text-ink">{row.account}</td><td className="px-4 py-2.5 text-right text-ink number-tabular">{currency(row.debit)}</td><td className="px-4 py-2.5 text-right text-ink number-tabular">{currency(row.credit)}</td><td className="px-4 py-2.5 text-right text-ink number-tabular">{currency(row.balance)}</td></tr>)}</tbody><tfoot className="bg-brand-50/40"><tr><td className="px-4 py-2.5 font-semibold text-ink">合计</td><td className="px-4 py-2.5 text-right font-semibold text-ink">{currency(trial.debitTotal)}</td><td className="px-4 py-2.5 text-right font-semibold text-ink">{currency(trial.creditTotal)}</td><td className="px-4 py-2.5 text-right font-semibold text-ink">{trial.balanced ? '平衡' : '不平衡'}</td></tr></tfoot></table></div>{trial.rows.length === 0 && <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="暂无已过账凭证" description="先录入凭证并完成审核/过账。" />}</div> : <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="正在加载试算平衡" description="数据来自后端已过账凭证。" />)}{tab === 'income' && (income ? <div><div className="mb-3 flex items-center justify-between text-[10px] text-muted"><span>数据来源：已过账凭证</span><StatusBadge tone="green">收入 {currency(income.revenue, 0)}</StatusBadge></div><div className="overflow-hidden rounded-xl border border-line"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-2.5">科目</th><th className="px-4 py-2.5">类型</th><th className="px-4 py-2.5 text-right">金额</th></tr></thead><tbody className="divide-y divide-line">{income.rows.map((row) => <tr key={row.account}><td className="px-4 py-2.5 text-ink">{row.account}</td><td className="px-4 py-2.5"><StatusBadge tone={row.type === '收入' ? 'green' : 'amber'}>{row.type}</StatusBadge></td><td className="px-4 py-2.5 text-right text-ink number-tabular">{currency(row.amount)}</td></tr>)}</tbody></table></div><div className="mt-3 grid grid-cols-3 gap-3"><div className="rounded-xl bg-slate-50 p-3"><div className="text-[10px] text-muted">收入</div><div className="mt-1 text-lg font-semibold text-emerald-600">{currency(income.revenue)}</div></div><div className="rounded-xl bg-slate-50 p-3"><div className="text-[10px] text-muted">费用</div><div className="mt-1 text-lg font-semibold text-amber-600">{currency(income.expense)}</div></div><div className="rounded-xl bg-brand-50 p-3"><div className="text-[10px] text-muted">利润</div><div className="mt-1 text-lg font-semibold text-brand-700">{currency(income.profit)}</div></div></div></div> : <EmptyState icon={<Coins className="h-5 w-5" />} title="正在加载利润表" description="数据来自后端已过账凭证。" />)}{tab === 'balance-sheet' && (balanceSheet ? <div><div className="mb-3 flex items-center justify-between text-[10px] text-muted"><span>数据来源：已过账凭证</span><StatusBadge tone={balanceSheet.balanced ? 'green' : 'red'}>{balanceSheet.balanced ? '资产 = 负债 + 权益' : '不平衡'}</StatusBadge></div><div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-slate-50 p-3"><div className="text-[10px] text-muted">资产</div><div className="mt-1 text-lg font-semibold text-ink">{currency(balanceSheet.assets)}</div></div><div className="rounded-xl bg-slate-50 p-3"><div className="text-[10px] text-muted">负债</div><div className="mt-1 text-lg font-semibold text-ink">{currency(balanceSheet.liabilities)}</div></div><div className="rounded-xl bg-slate-50 p-3"><div className="text-[10px] text-muted">所有者权益</div><div className="mt-1 text-lg font-semibold text-ink">{currency(balanceSheet.equity)}</div></div></div><div className="mt-3 overflow-hidden rounded-xl border border-line"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-2.5">类别</th><th className="px-4 py-2.5">项目</th><th className="px-4 py-2.5 text-right">金额</th></tr></thead><tbody className="divide-y divide-line">{balanceSheet.rows.map((row) => <tr key={`${row.category}-${row.item}`}><td className="px-4 py-2.5"><StatusBadge tone={row.category === '资产' ? 'blue' : row.category === '负债' ? 'amber' : 'green'}>{row.category}</StatusBadge></td><td className="px-4 py-2.5 text-ink">{row.item}</td><td className="px-4 py-2.5 text-right text-ink number-tabular">{currency(row.amount)}</td></tr>)}</tbody></table></div></div> : <EmptyState icon={<Landmark className="h-5 w-5" />} title="正在加载资产负债表" description="数据来自后端已过账凭证。" />)}{tab === 'cash' && (cashFlow ? <div><div className="mb-3 flex items-center justify-between text-[10px] text-muted"><span>数据来源：已过账凭证中的货币资金科目</span><StatusBadge tone="green">净增加 {currency(cashFlow.net)}</StatusBadge></div><div className="grid gap-3 sm:grid-cols-4"><div className="rounded-xl bg-slate-50 p-3"><div className="text-[10px] text-muted">经营活动</div><div className="mt-1 text-sm font-semibold text-ink">{currency(cashFlow.operating)}</div></div><div className="rounded-xl bg-slate-50 p-3"><div className="text-[10px] text-muted">投资活动</div><div className="mt-1 text-sm font-semibold text-ink">{currency(cashFlow.investing)}</div></div><div className="rounded-xl bg-slate-50 p-3"><div className="text-[10px] text-muted">筹资活动</div><div className="mt-1 text-sm font-semibold text-ink">{currency(cashFlow.financing)}</div></div><div className="rounded-xl bg-brand-50 p-3"><div className="text-[10px] text-muted">现金净增加</div><div className="mt-1 text-sm font-semibold text-brand-700">{currency(cashFlow.net)}</div></div></div><div className="mt-3 overflow-hidden rounded-xl border border-line"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-2.5">类别</th><th className="px-4 py-2.5">摘要</th><th className="px-4 py-2.5 text-right">金额</th></tr></thead><tbody className="divide-y divide-line">{cashFlow.rows.map((row, index) => <tr key={`${row.item}-${index}`}><td className="px-4 py-2.5"><StatusBadge>{row.category}</StatusBadge></td><td className="px-4 py-2.5 text-ink">{row.item}</td><td className="px-4 py-2.5 text-right text-ink number-tabular">{currency(row.amount)}</td></tr>)}</tbody></table></div>{cashFlow.rows.length === 0 && <EmptyState icon={<WalletCards className="h-5 w-5" />} title="暂无现金流量" description="过账包含货币资金科目的凭证后会显示。" />}</div> : <EmptyState icon={<WalletCards className="h-5 w-5" />} title="正在加载现金流量表" description="数据来自后端已过账凭证。" />)}</div></Card></div>
}

export function FixedAssets() {
  const { clients, apiMode, toast } = useAppStore()
  const clientId = clients[0]?.id || ''
  const [assets, setAssets] = useState<FixedAsset[]>([])
  const [selectedClientId, setSelectedClientId] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [disposeTarget, setDisposeTarget] = useState<FixedAsset | null>(null)
  const [form, setForm] = useState({ name: '', category: '电子设备', originalValue: '10000', salvageRate: '5', usefulMonths: '36', startDate: '2026-12-01' })
  const [disposeForm, setDisposeForm] = useState({ disposalDate: '2026-12-05', proceeds: '0', reason: '' })
  const refresh = () => {
    if (!apiMode) return
    getFixedAssetsApi().then(setAssets).catch((error) => toast({ title: '资产加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [apiMode])
  useEffect(() => {
    if (assets.length > 0 && !assets.some((asset) => asset.clientId === selectedClientId)) setSelectedClientId(assets[0].clientId)
    else if (assets.length === 0 && clients.length > 0 && !selectedClientId) setSelectedClientId(clients[0].id)
  }, [assets, clients, selectedClientId])
  const activeClientId = selectedClientId || assets[0]?.clientId || clients[0]?.id || ''
  const visibleAssets = selectedClientId ? assets.filter((asset) => asset.clientId === selectedClientId) : assets
  const create = async () => {
    if (!activeClientId) { toast({ title: '请先新增客户', tone: 'warning' }); return }
    if (!form.name || Number(form.originalValue) <= 0 || Number(form.usefulMonths) <= 0) { toast({ title: '请填写资产名称、原值和使用月数', tone: 'warning' }); return }
    setBusy(true)
    try {
      await createFixedAssetApi({ clientId: activeClientId, name: form.name, category: form.category, originalValue: Number(form.originalValue), salvageRate: Number(form.salvageRate) / 100, usefulMonths: Number(form.usefulMonths), startDate: form.startDate })
      setOpen(false)
      setForm({ name: '', category: '电子设备', originalValue: '10000', salvageRate: '5', usefulMonths: '36', startDate: '2026-12-01' })
      refresh()
      toast({ title: '资产已创建', description: form.name, tone: 'success' })
    } catch (error) {
      toast({ title: '创建资产失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }
  const depreciate = async () => {
    if (!activeClientId) { toast({ title: '请先新增客户', description: '固定资产必须归属到客户。', tone: 'warning' }); return }
    setBusy(true)
    try {
      const result = await depreciateAssetsApi(activeClientId, '2026-11')
      toast({ title: '折旧凭证已生成', description: `金额 ${currency(result.amount)} · ${result.assetCount} 项资产。`, tone: 'success' })
      refresh()
    } catch (error) {
      toast({ title: '计提折旧失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }
  const dispose = async () => {
    if (!disposeTarget) return
    setBusy(true)
    try {
      const result = await disposeFixedAssetApi(disposeTarget.id, { disposalDate: disposeForm.disposalDate, proceeds: Number(disposeForm.proceeds), reason: disposeForm.reason })
      setDisposeTarget(null)
      refresh()
      toast({ title: '资产已处置', description: `净值 ${currency(result.netBookValue)} · ${result.gainLoss >= 0 ? '收益' : '损失'} ${currency(Math.abs(result.gainLoss))}`, tone: 'success' })
    } catch (error) {
      toast({ title: '资产处置失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }
  const original = visibleAssets.reduce((sum, asset) => sum + asset.originalValue, 0)
  const accumulated = visibleAssets.reduce((sum, asset) => sum + asset.accumulatedDep, 0)
  const net = original - accumulated
  return <div className="animate-fade-up">
    <PageHeader eyebrow="固定资产" title="固定资产" description="资产卡片、折旧计提、处置与凭证生成。" actions={<><button onClick={depreciate} disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white disabled:opacity-50"><Coins className="h-4 w-4" /> {busy ? '处理中…' : '计提本月折旧'}</button><button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Plus className="h-4 w-4" /> 新增资产</button></>} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="资产原值" value={currency(original, 0)} hint={`${visibleAssets.length} 项资产`} icon={<Boxes className="h-5 w-5" />} /><StatCard label="累计折旧" value={currency(accumulated, 0)} hint={`本月计提 ${currency(visibleAssets.reduce((sum, asset) => sum + asset.monthlyDep, 0))}`} icon={<Coins className="h-5 w-5" />} tone="blue" /><StatCard label="净值" value={currency(net, 0)} hint={`净值率 ${original ? (net / original * 100).toFixed(1) : 0}%`} icon={<BarChart3 className="h-5 w-5" />} tone="green" /></div>
    <Card className="mt-4"><CardHeader title="资产卡片" description="折旧方法：年限平均法" action={<Select value={activeClientId} onChange={(event) => setSelectedClientId(event.target.value)} className="w-[220px]">{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</Select>} /><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">资产类别</th><th className="px-3 py-3">资产名称</th><th className="px-3 py-3">启用日期</th><th className="px-3 py-3">原值</th><th className="px-3 py-3">累计折旧</th><th className="px-3 py-3">月折旧</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{visibleAssets.map((asset) => <tr key={asset.id} className="table-row-hover"><td className="px-4 py-3 text-muted">{asset.category}</td><td className="px-3 py-3 font-medium text-ink">{asset.name}</td><td className="px-3 py-3 text-muted">{asset.startDate}</td><td className="px-3 py-3 text-ink">{currency(asset.originalValue)}</td><td className="px-3 py-3 text-muted">{currency(asset.accumulatedDep)}</td><td className="px-3 py-3 text-muted">{currency(asset.monthlyDep)}</td><td className="px-3 py-3"><StatusBadge>{asset.status}</StatusBadge></td><td className="px-3 py-3"><button disabled={asset.status === '已处置'} onClick={() => { setDisposeTarget(asset); setDisposeForm({ disposalDate: '2026-12-05', proceeds: '0', reason: '' }) }} className="text-[10px] font-medium text-brand-600 disabled:text-slate-300">处置</button></td></tr>)}</tbody></table></div>{visibleAssets.length === 0 && <EmptyState icon={<Boxes className="h-5 w-5" />} title="暂无固定资产" description="点击新增资产创建资产卡片。" />}</Card>
    <Card className="mt-4"><CardHeader title="本月折旧凭证" description="系统自动生成，待审核后过账" /><div className="flex items-center justify-between p-5"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><FileText className="h-5 w-5" /></div><div><div className="text-xs font-medium text-ink">计提固定资产折旧</div><div className="mt-1 text-[10px] text-muted">借：管理费用-折旧费 {currency(visibleAssets.reduce((sum, asset) => sum + asset.monthlyDep, 0))} · 贷：累计折旧</div></div></div><StatusBadge tone="amber">待审核</StatusBadge></div></Card>
    <Modal open={open} onClose={() => setOpen(false)} title="新增资产" description="创建资产卡片后可按月计提折旧。" footer={<><button onClick={() => setOpen(false)} className="h-9 rounded-lg border border-line px-4 text-xs text-muted">取消</button><button onClick={create} disabled={busy} className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white disabled:opacity-50">保存</button></>}><div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">资产名称 *</label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">资产类别</label><Select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option>电子设备</option><option>运输设备</option><option>办公家具</option><option>机器设备</option><option>房屋建筑物</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">启用日期</label><Input type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">原值</label><Input type="number" value={form.originalValue} onChange={(event) => setForm({ ...form, originalValue: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">残值率 %</label><Input type="number" value={form.salvageRate} onChange={(event) => setForm({ ...form, salvageRate: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">使用月数</label><Input type="number" value={form.usefulMonths} onChange={(event) => setForm({ ...form, usefulMonths: event.target.value })} /></div></div></Modal>
    <Modal open={Boolean(disposeTarget)} onClose={() => setDisposeTarget(null)} title="处置资产" description={disposeTarget ? `${disposeTarget.name} · 原值 ${currency(disposeTarget.originalValue)} · 净值 ${currency(disposeTarget.originalValue - disposeTarget.accumulatedDep)}` : ''} footer={<><button onClick={() => setDisposeTarget(null)} className="h-9 rounded-lg border border-line px-4 text-xs text-muted">取消</button><button onClick={dispose} disabled={busy} className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white disabled:opacity-50">确认处置</button></>}><div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] text-muted">处置日期</label><Input type="date" value={disposeForm.disposalDate} onChange={(event) => setDisposeForm({ ...disposeForm, disposalDate: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">处置收入</label><Input type="number" value={disposeForm.proceeds} onChange={(event) => setDisposeForm({ ...disposeForm, proceeds: event.target.value })} /></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">处置原因</label><Textarea value={disposeForm.reason} onChange={(event) => setDisposeForm({ ...disposeForm, reason: event.target.value })} /></div></div></Modal>
  </div>
}

export function Payroll() {
  const { clients, apiMode, toast } = useAppStore()
  const clientId = clients[0]?.id || ''
  const emptyRun: PayrollRun = { id: '', clientId, clientName: clients[0]?.name || '未选择客户', period: '2026-11', status: '待审核', grossTotal: 0, socialTotal: 0, taxTotal: 0, netTotal: 0, items: [] }
  const [runs, setRuns] = useState<PayrollRun[]>([])
  const [busy, setBusy] = useState(false)
  const active = runs[0] || emptyRun
  const refresh = () => {
    if (!apiMode) return
    getPayrollRunsApi().then(setRuns).catch((error) => toast({ title: '工资表加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [apiMode])
  const calculate = async () => {
    if (!clientId) { toast({ title: '请先新增客户', description: '工资表必须归属到客户。', tone: 'warning' }); return }
    setBusy(true)
    try {
      const run = await calculatePayrollApi(clientId, '2026-11')
      setRuns((items) => [run, ...items.filter((item) => item.id !== run.id)])
      toast({ title: '工资表已计算（API）', description: `${run.items.length} 人 · 应发 ${currency(run.grossTotal)}`, tone: 'success' })
    } catch (error) {
      toast({ title: '工资计算失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }
  const post = async () => {
    if (!active.id) { toast({ title: '请先生成工资表', tone: 'warning' }); return }
    setBusy(true)
    try {
      const run = await postPayrollApi(active.id)
      setRuns((items) => items.map((item) => item.id === run.id ? run : item))
      toast({ title: '工资凭证已生成（API）', description: '已写入凭证模块，等待审核。', tone: 'success' })
    } catch (error) {
      toast({ title: '生成工资凭证失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="工资社保" title="工资与社保" description="工资表、个税累计预扣、社保公积金明细与工资凭证。" actions={<><button onClick={calculate} disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink disabled:opacity-50"><Upload className="h-4 w-4 text-brand-500" /> {busy ? '处理中…' : '计算本月工资'}</button><button onClick={post} disabled={busy || active.status === '已生成凭证'} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white disabled:opacity-50"><Coins className="h-4 w-4" /> {active.status === '已生成凭证' ? '凭证已生成' : '生成工资凭证'}</button></>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="在职员工" value={String(active.items.length)} hint="当前工资表" icon={<Coins className="h-5 w-5" />} /><StatCard label="应发工资" value={currency(active.grossTotal)} hint={`期间 ${active.period}`} icon={<FileText className="h-5 w-5" />} tone="blue" /><StatCard label="个税合计" value={currency(active.taxTotal)} hint="累计预扣法" icon={<Landmark className="h-5 w-5" />} tone="amber" /><StatCard label="社保公积金" value={currency(active.socialTotal)} hint="单位 + 个人" icon={<ShieldCheck className="h-5 w-5" />} tone="green" /></div><Card className="mt-4"><CardHeader title={`${active.period} 工资表`} description={`${active.clientName} · ${active.items.length} 人`} action={<StatusBadge tone={active.status === '已生成凭证' ? 'green' : 'amber'}>{active.status}</StatusBadge>} /><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">姓名</th><th className="px-3 py-3">部门</th><th className="px-3 py-3">应发工资</th><th className="px-3 py-3">个人社保</th><th className="px-3 py-3">个人公积金</th><th className="px-3 py-3">个税</th><th className="px-3 py-3">实发工资</th><th className="px-3 py-3">状态</th></tr></thead><tbody className="divide-y divide-line">{active.items.map((item) => <tr key={item.name} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{item.name}</td><td className="px-3 py-3 text-muted">{item.department}</td><td className="px-3 py-3 text-ink">{currency(item.gross)}</td><td className="px-3 py-3 text-muted">{currency(item.social)}</td><td className="px-3 py-3 text-muted">{currency(item.housingFund)}</td><td className="px-3 py-3 text-muted">{currency(item.tax)}</td><td className="px-3 py-3 font-medium text-emerald-600">{currency(item.net)}</td><td className="px-3 py-3"><StatusBadge>已计算</StatusBadge></td></tr>)}</tbody></table></div></Card><div className="mt-4 grid gap-4 xl:grid-cols-2"><Card><CardHeader title="社保公积金基数" description="邯郸市 2026 年度缴费基数" /><div className="grid grid-cols-2 gap-3 p-5">{[['养老保险', '单位 16% / 个人 8%'], ['医疗保险', '单位 8% / 个人 2%'], ['失业保险', '单位 0.7% / 个人 0.3%'], ['工伤保险', '单位 0.4% / 个人 0%'], ['生育保险', '单位 0.8% / 个人 0%'], ['住房公积金', '单位 12% / 个人 12%']].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] text-muted">{label}</div><div className="mt-1 text-[11px] font-medium text-ink">{value}</div></div>)}</div></Card><Card><CardHeader title="工资凭证预览" /><div className="space-y-3 p-5 text-[11px]"><div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="text-muted">借：管理费用-工资</span><span className="font-medium text-ink">{currency(active.grossTotal)}</span></div><div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="text-muted">贷：应付职工薪酬</span><span className="font-medium text-ink">{currency(active.grossTotal)}</span></div><div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="text-muted">借：管理费用-社保公积金</span><span className="font-medium text-ink">{currency(active.socialTotal)}</span></div><div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="text-muted">贷：其他应付款-社保公积金</span><span className="font-medium text-ink">{currency(active.socialTotal)}</span></div><button onClick={post} disabled={busy || active.status === '已生成凭证'} className="mt-2 h-8 w-full rounded-lg bg-brand-500 text-[10px] font-medium text-white disabled:opacity-50">{active.status === '已生成凭证' ? '工资凭证已生成' : '生成工资凭证'}</button></div></Card></div></div>
}

export function Migration() {
  const { clients, toast } = useAppStore()
  const [rows, setRows] = useState<MigrationBatchApi[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [form, setForm] = useState({ clientId: '', type: '期初余额', filename: '', rowCount: '120', errorCount: '0' })

  const refresh = () => {
    getMigrationsApi().then(setRows).catch((error) => toast({ title: '迁移任务加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])
  useEffect(() => { if (!form.clientId && clients[0]) setForm((value) => ({ ...value, clientId: clients[0].id })) }, [clients, form.clientId])

  const create = async () => {
    if (!form.clientId || !form.filename) { toast({ title: '请选择客户并填写文件名', tone: 'warning' }); return }
    try {
      const created = await createMigrationApi({ clientId: form.clientId, type: form.type, filename: form.filename, rowCount: Number(form.rowCount), errorCount: Number(form.errorCount) })
      setRows((items) => [created, ...items])
      setOpen(false)
      toast({ title: created.status === '校验通过' ? '迁移校验通过' : '迁移校验失败', description: created.batchNo, tone: created.status === '校验通过' ? 'success' : 'warning' })
    } catch (error) {
      toast({ title: '创建迁移任务失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const commit = async (row: MigrationBatchApi) => {
    setBusy(row.id)
    try {
      const updated = await commitMigrationApi(row.id)
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: '迁移已正式导入', description: row.batchNo, tone: 'success' })
    } catch (error) {
      toast({ title: '导入失败', description: error instanceof Error ? error.message : '校验未通过', tone: 'error' })
    } finally { setBusy('') }
  }

  return <div className="animate-fade-up"><PageHeader eyebrow="旧账迁移" title="旧账迁移" description="导入期初余额、凭证、客户、固定资产和工资表；校验通过后才能正式导入。" actions={<button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Upload className="h-4 w-4" /> 新建迁移任务</button>} /><div className="grid gap-3 sm:grid-cols-4"><StatCard label="迁移批次" value={String(rows.length)} hint="当前租户" icon={<Upload className="h-5 w-5" />} /><StatCard label="校验通过" value={String(rows.filter((row) => row.status === '校验通过').length)} hint="可正式导入" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="校验失败" value={String(rows.filter((row) => row.status === '校验失败').length)} hint="需修正错误" icon={<AlertTriangle className="h-5 w-5" />} tone="red" /><StatCard label="已导入" value={String(rows.filter((row) => row.status === '已导入').length)} hint="完成迁移" icon={<ShieldCheck className="h-5 w-5" />} tone="blue" /></div><div className="mt-4 grid gap-4 xl:grid-cols-[1fr_320px]"><Card><CardHeader title="迁移任务" description="按步骤校验，避免把错误数据带入新账套" /><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">批次号</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">类型</th><th className="px-3 py-3">文件</th><th className="px-3 py-3">行数/错误</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-brand-600">{row.batchNo}</td><td className="px-3 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.type}</td><td className="px-3 py-3 text-muted">{row.filename}</td><td className="px-3 py-3 text-muted">{row.rowCount} / {row.errorCount}</td><td className="px-3 py-3"><StatusBadge tone={row.status === '校验通过' || row.status === '已导入' ? 'green' : 'red'}>{row.status}</StatusBadge></td><td className="px-3 py-3"><button disabled={busy === row.id || row.status !== '校验通过'} onClick={() => commit(row)} className="text-[10px] font-medium text-brand-600 disabled:text-slate-300">{row.status === '已导入' ? '已导入' : '正式导入'}</button></td></tr>)}</tbody></table></div>{rows.length === 0 && <EmptyState icon={<Upload className="h-5 w-5" />} title="暂无迁移任务" description="点击新建迁移任务上传旧账数据。" />}</Card><Card><CardHeader title="迁移须知" /><div className="space-y-3 p-5 text-[10px] leading-5 text-muted"><div className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> 导入前会做只读试算，不写入正式账套。</div><div className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> 支持按客户分批迁移，失败行可下载错误报告。</div><div className="flex gap-2"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" /> 已结账期间的数据不能直接迁移。</div><div className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" /> 迁移过程全量审计，保留原始文件与导入批次。</div></div></Card></div><Modal open={open} onClose={() => setOpen(false)} title="新建迁移任务" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={create}>上传并校验</button></>}><div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">客户 *</label><Select value={form.clientId} onChange={(event) => setForm({ ...form, clientId: event.target.value })}>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</Select></div><div><label className="mb-1 block text-[11px] text-muted">迁移类型</label><Select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option>期初余额</option><option>凭证</option><option>客户</option><option>固定资产</option><option>工资表</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">文件名 *</label><Input value={form.filename} onChange={(event) => setForm({ ...form, filename: event.target.value })} placeholder="如：恒锦_期初余额_2026.xlsx" /></div><div><label className="mb-1 block text-[11px] text-muted">数据行数</label><Input type="number" value={form.rowCount} onChange={(event) => setForm({ ...form, rowCount: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">错误行数</label><Input type="number" value={form.errorCount} onChange={(event) => setForm({ ...form, errorCount: event.target.value })} /></div></div></Modal></div>
}

export function BookkeepingSettings() {
  return <SettingsForm
    settingKey="ui:bookkeeping-settings"
    title="记账设置"
    description="科目表、凭证规则、结账流程和 AI 生成策略；保存后写入租户设置。"
    items={[
      { label: '默认会计准则', value: '小企业会计准则' },
      { label: '会计年度', value: '日历年（1 月 1 日 - 12 月 31 日）' },
      { label: '记账本位币', value: '人民币 CNY' },
      { label: '凭证字号规则', value: '记-{0000}' },
      { label: '结账方式', value: '按月结账' },
      { label: '反结账权限', value: '仅租户管理员/主管' },
    ]}
    toggles={[
      'AI 根据发票生成凭证草稿',
      '工资表自动生成工资凭证',
      '固定资产自动计提折旧',
      '结账前强制运行试算平衡',
      '已过账凭证禁止直接修改',
    ]}
  />
}
