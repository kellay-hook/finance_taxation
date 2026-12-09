import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ClipboardCheck, FileCheck2, Filter, Plus, ReceiptText, RefreshCw, ShieldCheck, Sparkles, Trash2, Upload, WalletCards, XCircle } from 'lucide-react'
import { Card, CardHeader, EmptyState, Input, Modal, PageHeader, ProgressBar, SearchInput, Select, StatCard, StatusBadge, Tabs, Textarea, Toggle } from '../components/ui'
import { approveInvoiceApi, authenticateInvoiceApi, batchSelectInvoicesApi, createInvoiceApi, getInvoiceApi, getInvoicesApi, redFlushInvoiceApi, selectInvoiceApi, submitInvoiceApi, voidInvoiceApi } from '../lib/api'
import { useAppStore } from '../store'
import { SettingsForm } from '../components/SettingsForm'
import { currency } from '../lib/format'
import type { Invoice } from '../types'

export function InvoiceIssue() {
  const navigate = useNavigate()
  const { addInvoice, clients, contracts, invoices, apiMode, toast, setAiOpen, userName, tenantName } = useAppStore()
  const [clientId, setClientId] = useState('')
  const [type, setType] = useState<Invoice['type']>('数电专票')
  const [amount, setAmount] = useState('36000')
  const [rate, setRate] = useState('6')
  const [summary, setSummary] = useState('现代服务*代理记账服务')
  const [aiLoading, setAiLoading] = useState(false)
  const client = clients.find((item) => item.id === clientId) || clients[0] || { id: '', name: '请选择客户', taxNo: '—', taxpayerType: '一般纳税人', industry: '—', region: '—', advisor: '—', level: 'C' as const, status: '服务中', contact: '—', phone: '—', tags: [], completeness: 0, contractCount: 0, monthlyFee: 0, outstanding: 0, credentialCount: 0, lastLogin: '—', createdAt: '—' }
  const tax = Number(amount) / (1 + Number(rate) / 100) * Number(rate) / 100
  const total = Number(amount) || 0
  useEffect(() => {
    if (clients.length > 0 && !clients.some((item) => item.id === clientId)) setClientId(clients[0].id)
  }, [clients, clientId])

  const aiDraft = () => {
    setAiLoading(true)
    const contract = contracts.find((item) => item.amount > item.received) || contracts[0]
    setTimeout(() => {
      setType('数电专票'); setRate('6'); setSummary('现代服务*代理记账服务')
      if (contract) {
        setClientId(contract.clientId)
        setAmount(String(Math.max(0, contract.amount || 0)))
        toast({ title: 'AI 草稿已生成', description: `已从合同 ${contract.no} 读取客户与金额，请人工确认后提交。`, tone: 'success' })
      } else if (clients[0]) {
        setClientId(clients[0].id)
        toast({ title: 'AI 草稿已生成', description: '当前没有可带入的合同，已使用客户默认信息，请补充开票金额。', tone: 'info' })
      } else {
        toast({ title: '无法生成草稿', description: '请先在客户管理中新增客户。', tone: 'warning' })
      }
      setAiLoading(false)
    }, 300)
  }
  const saveDraft = async () => {
    if (!client.id) { toast({ title: '请先新增客户', tone: 'warning' }); return }
    if (!apiMode) { toast({ title: '未连接后端服务', tone: 'error' }); return }
    try {
      const created = await createInvoiceApi({ clientId: client.id, direction: '销项', type, amount: total, tax: Number(tax.toFixed(2)), date: '2026-12-05', owner: '张敏' })
      addInvoice(created)
      toast({ title: '发票草稿已保存', description: `${client.name} · ${currency(total)}`, tone: 'success' })
    } catch (error) {
      toast({ title: '保存草稿失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  const submit = async () => {
    if (apiMode) {
      try {
        const created = await createInvoiceApi({ clientId: client.id, direction: '销项', type, amount: total, tax: Number(tax.toFixed(2)), date: '2026-12-05', owner: '张敏' })
        const submitted = await submitInvoiceApi(created.id)
        addInvoice(submitted)
        toast({ title: '开票草稿已提交审批（API）', description: `${client.name} · ${type} · 含税 ${currency(total)}。`, tone: 'success' })
      } catch (error) {
        toast({ title: '提交开票失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '发票必须写入后端数据库后才能提交审批。', tone: 'error' })
  }

  return <div className="animate-fade-up">
    <PageHeader eyebrow="发票开具" title="发票开具" description="从合同、客户和商品编码生成发票草稿；AI 可辅助填充，提交后进入审批。" actions={<><button onClick={() => setAiOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-xs font-medium text-white"><Sparkles className="h-4 w-4 text-brand-400" /> AI 开票助手</button><button onClick={() => navigate('/app/invoices/manage')} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink">发票管理</button></>} />
    <div className="mb-4 grid gap-3 sm:grid-cols-3"><Card className="p-4"><div className="text-[10px] text-muted">当前企业可用额度</div><div className="mt-2 text-2xl font-semibold text-ink">100,000.00</div><div className="mt-1 text-[10px] text-muted">总额度 100,000.00 · 当日已开 0.00</div><ProgressBar value={0} className="mt-2" /></Card><Card className="p-4"><div className="text-[10px] text-muted">本月已开票</div><div className="mt-2 text-2xl font-semibold text-ink">{invoices.filter((item) => item.direction === '销项').length} 份</div><div className="mt-1 text-[10px] text-emerald-600">含税金额 {currency(invoices.filter((item) => item.direction === '销项').reduce((sum, item) => sum + item.amount, 0))}</div></Card><Card className="p-4"><div className="text-[10px] text-muted">待审批草稿</div><div className="mt-2 text-2xl font-semibold text-ink">{invoices.filter((item) => item.status === '待审批').length}</div><div className="mt-1 text-[10px] text-amber-600">等待人工审批</div></Card></div>
    <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
      <Card>
        <CardHeader title="开票信息" description="选择客户、票种、商品编码和金额；支持从合同一键带入。" action={<button onClick={aiDraft} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-50 px-3 text-[11px] font-medium text-brand-700 hover:bg-brand-100">{aiLoading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} {aiLoading ? '读取合同中…' : 'AI 生成草稿'}</button>} />
        <div className="space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] font-medium text-muted">客户 *</label><Select value={clientId} onChange={(event) => setClientId(event.target.value)}>{clients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></div><div><label className="mb-1 block text-[11px] font-medium text-muted">发票类型 *</label><Select value={type} onChange={(event) => setType(event.target.value as Invoice['type'])}><option>数电专票</option><option>数电普票</option><option>增值税专票</option><option>增值税普票</option></Select></div><div><label className="mb-1 block text-[11px] font-medium text-muted">购方税号</label><Input value={client.taxNo} readOnly className="bg-slate-50 text-muted" /></div><div><label className="mb-1 block text-[11px] font-medium text-muted">开票日期</label><Input type="date" value="2026-12-05" readOnly className="bg-slate-50 text-muted" /></div></div>
          <div className="rounded-xl border border-line"><div className="grid grid-cols-[1.4fr_80px_100px_90px_36px] gap-2 border-b border-line bg-slate-50 px-3 py-2 text-[9px] font-medium text-muted"><span>商品 / 服务名称</span><span>税率</span><span>含税金额</span><span>税额</span><span /></div><div className="grid grid-cols-[1.4fr_80px_100px_90px_36px] items-center gap-2 px-3 py-3"><Input value={summary} onChange={(event) => setSummary(event.target.value)} /><Select value={rate} onChange={(event) => setRate(event.target.value)}><option>6</option><option>3</option><option>1</option><option>13</option><option>9</option></Select><Input value={amount} onChange={(event) => setAmount(event.target.value)} /><span className="text-right text-[11px] text-muted">{tax.toFixed(2)}</span><button onClick={() => { setSummary(''); setAmount('0'); toast({ title: '已移除明细行', tone: 'info' }) }} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500"><Trash2 className="h-3.5 w-3.5" /></button></div></div>
          <button onClick={() => toast({ title: '当前为单行明细演示', description: '多行商品明细与折扣行将在后续版本开放。', tone: 'info' })} className="inline-flex h-8 items-center gap-1 rounded-lg border border-dashed border-line px-3 text-[10px] text-muted hover:border-brand-300 hover:text-brand-600"><Plus className="h-3 w-3" /> 添加明细行</button>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] font-medium text-muted">备注</label><Textarea placeholder="开票备注、项目地址等" className="min-h-20" /></div><div className="rounded-xl bg-slate-50 p-4"><div className="flex items-center justify-between text-[11px]"><span className="text-muted">价税合计</span><span className="font-semibold text-ink">{currency(total)}</span></div><div className="mt-2 flex items-center justify-between text-[11px]"><span className="text-muted">其中税额</span><span className="font-medium text-ink">{currency(tax)}</span></div><div className="mt-2 flex items-center justify-between text-[11px]"><span className="text-muted">不含税金额</span><span className="font-medium text-ink">{currency(total - tax)}</span></div><div className="mt-3 rounded-lg bg-white px-3 py-2 text-[9px] leading-5 text-muted"><ShieldCheck className="mr-1 inline h-3 w-3 text-emerald-500" /> 提交后进入开票审批；高风险客户或大额发票需要双人复核。</div></div></div>
          <div className="flex items-center justify-end gap-2 border-t border-line pt-4"><button onClick={saveDraft} className="h-9 rounded-lg border border-line px-4 text-xs text-muted">保存草稿</button><button onClick={submit} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white hover:bg-brand-600"><ReceiptText className="h-4 w-4" /> 提交开票审批</button></div>
        </div>
      </Card>
      <div className="space-y-4">
        <Card><CardHeader title="开票预览" description="数电票版式预览" /><div className="p-5"><div className="rounded-xl border-2 border-brand-200 bg-gradient-to-br from-white to-brand-50/30 p-4"><div className="flex items-center justify-between border-b border-brand-100 pb-3"><div><div className="text-xs font-semibold text-ink">电子发票（增值税专用发票）</div><div className="mt-0.5 text-[9px] text-muted">数电票 · 预览</div></div><div className="text-right text-[9px] text-muted">发票号码<br /><span className="font-mono text-[10px] text-ink">26112000000098231004</span></div></div><div className="mt-3 grid grid-cols-2 gap-3 text-[9px]"><div><div className="text-muted">购买方</div><div className="mt-0.5 text-[10px] font-medium text-ink">{client.name}</div><div className="text-muted">{client.taxNo}</div></div><div><div className="text-muted">销售方</div><div className="mt-0.5 text-[10px] font-medium text-ink">{tenantName}</div><div className="text-muted">当前租户</div></div></div><div className="mt-3 rounded-lg bg-white/80 p-3"><div className="flex justify-between text-[9px] text-muted"><span>{summary}</span><span>{currency(total)}</span></div><div className="mt-2 flex justify-between text-[9px] text-muted"><span>税率 {rate}% · 税额</span><span>{currency(tax)}</span></div><div className="mt-2 border-t border-line pt-2 flex justify-between text-[10px] font-semibold text-ink"><span>价税合计</span><span>{currency(total)}</span></div></div><div className="mt-3 flex items-center justify-between text-[8px] text-muted"><span>开票人：{userName}</span><span>复核人：待审批</span><span>业务数据</span></div></div></div></Card>
        <Card><CardHeader title="开票设置提醒" /><div className="space-y-3 p-5 text-[10px] leading-5 text-muted"><div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" /> 小规模纳税人本季发票金额 ≥ 25 万显示黄色提醒，≥ 30 万显示红色提醒。</div><div className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> 当前客户为一般纳税人，不适用小规模额度提醒。</div><div className="flex items-start gap-2"><FileCheck2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" /> 已启用数电票自动交付，开票成功后通过短信/邮件发送。</div></div></Card>
      </div>
    </div>
  </div>
}

export function InvoiceInput() {
  const { invoices, clients, addInvoice, setInvoices, updateInvoiceStatus, apiMode, toast } = useAppStore()
  const [selected, setSelected] = useState<string[]>([])
  const inputs = invoices.filter((invoice) => invoice.direction === '进项')
  const unselected = inputs.filter((invoice) => invoice.status !== '已勾选' && invoice.status !== '已红冲' && invoice.status !== '已作废')
  const selectedCount = inputs.filter((invoice) => invoice.status === '已勾选').length
  const authenticated = inputs.filter((invoice) => invoice.status === '已认证').length
  const abnormal = inputs.filter((invoice) => invoice.status === '异常').length
  const refresh = async () => {
    try {
      const rows = await getInvoicesApi()
      setInvoices(rows)
      toast({ title: '发票数据已更新', description: `同步 ${rows.length} 张发票`, tone: 'success' })
    } catch (error) {
      toast({ title: '更新失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const importInvoices = async (file: File) => {
    try {
      const text = await file.text()
      const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
      const start = lines[0]?.includes('客户') || lines[0]?.toLowerCase().includes('client') ? 1 : 0
      let created = 0
      for (const line of lines.slice(start)) {
        const [clientName, type = '增值税专票', amount = '0', tax = '0', date = '2026-11-30'] = line.split(',').map((value) => value.trim())
        const client = clients.find((item) => item.name === clientName)
        if (!client || Number(amount) <= 0) continue
        const invoice = await createInvoiceApi({ clientId: client.id, direction: '进项', type, amount: Number(amount), tax: Number(tax), date, owner: '张敏' })
        addInvoice(invoice)
        created += 1
      }
      toast({ title: '进项发票导入完成', description: `成功导入 ${created} 张`, tone: 'success' })
    } catch (error) {
      toast({ title: '导入失败', description: error instanceof Error ? error.message : '请检查 CSV 格式', tone: 'error' })
    }
  }

  const toggle = (id: string) => setSelected((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id])
  const batch = async () => {
    if (selected.length === 0) { toast({ title: '请选择发票', tone: 'warning' }); return }
    if (apiMode) {
      try {
        const rows = await batchSelectInvoicesApi(selected)
        rows.forEach((invoice) => updateInvoiceStatus(invoice.id, invoice.status))
        setSelected([])
        toast({ title: '批量勾选成功', description: `${rows.length} 张进项发票已勾选。`, tone: 'success' })
      } catch (error) {
        toast({ title: '批量勾选失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '勾选结果必须写入后端。', tone: 'error' })
  }
  const selectOne = async (id: string) => {
    if (apiMode) {
      try {
        const invoice = await selectInvoiceApi(id)
        updateInvoiceStatus(invoice.id, invoice.status)
        toast({ title: '发票已勾选', tone: 'success' })
      } catch (error) {
        toast({ title: '勾选失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    updateInvoiceStatus(id, '已勾选')
  }
  const authenticate = async (id: string) => {
    if (apiMode) {
      try {
        const invoice = await authenticateInvoiceApi(id)
        updateInvoiceStatus(invoice.id, invoice.status)
        toast({ title: '发票已认证', tone: 'success' })
      } catch (error) {
        toast({ title: '认证失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    updateInvoiceStatus(id, '已认证')
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="进项勾选" title="进项勾选" description="按当前所属期汇总进项发票，支持快速勾选、认证和未勾选分析。" actions={<><label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Upload className="h-4 w-4 text-brand-500" /> 导入发票<input type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importInvoices(file) }} /></label><button onClick={batch} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><ClipboardCheck className="h-4 w-4" /> 批量勾选（{selected.length}）</button></>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="进项发票" value={String(inputs.length)} hint="当前租户" icon={<ReceiptText className="h-5 w-5" />} /><StatCard label="已勾选" value={String(selectedCount)} hint="可签名" icon={<FileCheck2 className="h-5 w-5" />} tone="green" /><StatCard label="已认证" value={String(authenticated)} hint="已抵扣" icon={<ShieldCheck className="h-5 w-5" />} tone="blue" /><StatCard label="异常发票" value={String(abnormal)} hint="需人工核查" icon={<AlertTriangle className="h-5 w-5" />} tone="red" /></div><Card className="mt-4"><div className="flex items-center justify-between border-b border-line px-4 py-3"><div className="flex items-center gap-2"><StatusBadge tone="amber">当前所属期 2026-11</StatusBadge><span className="text-[10px] text-muted">共 {unselected.length} 张待勾选</span></div><button onClick={refresh} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[10px] text-muted"><RefreshCw className="h-3 w-3" /> 更新数据</button></div><div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">勾选</th><th className="px-3 py-3">发票号码</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">类型</th><th className="px-3 py-3">金额</th><th className="px-3 py-3">税额</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">开票日期</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{inputs.map((invoice) => <tr key={invoice.id} className="table-row-hover"><td className="px-4 py-3"><input type="checkbox" checked={selected.includes(invoice.id)} onChange={() => toggle(invoice.id)} disabled={invoice.status === '已勾选' || invoice.status === '已红冲' || invoice.status === '已作废'} /></td><td className="px-3 py-3 font-mono text-[10px] text-muted">{invoice.no}</td><td className="px-3 py-3 font-medium text-ink">{invoice.clientName}</td><td className="px-3 py-3 text-muted">{invoice.type}</td><td className="px-3 py-3 font-medium text-ink">{currency(invoice.amount)}</td><td className="px-3 py-3 text-muted">{currency(invoice.tax)}</td><td className="px-3 py-3"><StatusBadge>{invoice.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{invoice.date}</td><td className="px-3 py-3"><button onClick={() => selectOne(invoice.id)} disabled={invoice.status === '已勾选' || invoice.status === '已红冲' || invoice.status === '已作废'} className="text-[10px] font-medium text-brand-600 disabled:text-slate-300">勾选</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => authenticate(invoice.id)} disabled={invoice.status === '已认证' || invoice.status === '已红冲' || invoice.status === '已作废'} className="text-[10px] text-emerald-600 disabled:text-slate-300">认证</button></td></tr>)}</tbody></table></div></Card></div>
}

export function InvoiceManage() {
  const navigate = useNavigate()
  const { invoices, updateInvoiceStatus, apiMode, toast } = useAppStore()
  const [tab, setTab] = useState('output')
  const [query, setQuery] = useState('')
  const filtered = invoices.filter((invoice) => (tab === 'output' ? invoice.direction === '销项' : invoice.direction === '进项') && (!query || invoice.clientName.includes(query) || invoice.no.includes(query)))
  const redFlush = async (invoice: Invoice) => {
    if (apiMode) {
      try {
        await redFlushInvoiceApi(invoice.id)
        updateInvoiceStatus(invoice.id, '已红冲')
        toast({ title: '红冲成功（API）', description: `${invoice.no} 已红冲。`, tone: 'success' })
      } catch (error) {
        toast({ title: '红冲失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    updateInvoiceStatus(invoice.id, '已红冲')
    toast({ title: '红冲申请已创建', description: `${invoice.no} 已进入红冲审批。`, tone: 'success' })
  }
  const voidInvoice = async (invoice: Invoice) => {
    try {
      await voidInvoiceApi(invoice.id)
      updateInvoiceStatus(invoice.id, '已作废')
      toast({ title: '发票已作废', description: invoice.no, tone: 'success' })
    } catch (error) {
      toast({ title: '作废失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  const approve = async (invoice: Invoice) => {
    if (!apiMode) { updateInvoiceStatus(invoice.id, '已开具'); toast({ title: '发票已开具', tone: 'success' }); return }
    try {
      await approveInvoiceApi(invoice.id)
      updateInvoiceStatus(invoice.id, '已开具')
      toast({ title: '发票已批准并开具（API）', description: invoice.no, tone: 'success' })
    } catch (error) {
      toast({ title: '审批失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  const exportInvoices = () => {
    const header = ['发票号码', '客户', '类型', '方向', '含税金额', '税额', '状态', '开票日期', '开票人']
    const lines = filtered.map((invoice) => [invoice.no, invoice.clientName, invoice.type, invoice.direction, invoice.amount, invoice.tax, invoice.status, invoice.date, invoice.owner].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    const blob = new Blob(['\ufeff' + [header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url; link.download = `发票清单_${new Date().toISOString().slice(0, 10)}.csv`; link.click()
    URL.revokeObjectURL(url)
    toast({ title: '发票清单已导出', description: `共 ${filtered.length} 条`, tone: 'success' })
  }

  return <div className="animate-fade-up"><PageHeader eyebrow="发票管理" title="发票管理" description="统一查看销项、进项、认证、勾选、红冲、作废与异常发票。" actions={<button onClick={exportInvoices} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Upload className="h-4 w-4 text-brand-500" /> 导出</button>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="销项发票" value={String(invoices.filter((invoice) => invoice.direction === '销项').length)} hint={`含税 ${currency(invoices.filter((invoice) => invoice.direction === '销项').reduce((sum, invoice) => sum + invoice.amount, 0))}`} icon={<ReceiptText className="h-5 w-5" />} /><StatCard label="进项已认证" value={String(invoices.filter((invoice) => invoice.direction === '进项' && invoice.status === '已认证').length)} hint="已完成认证" icon={<ShieldCheck className="h-5 w-5" />} tone="green" /><StatCard label="异常发票" value={String(invoices.filter((invoice) => invoice.status === '异常').length)} hint="需人工核查" icon={<AlertTriangle className="h-5 w-5" />} tone="red" /><StatCard label="综合税负率" value="2.1%" hint="行业均值 2.4%" icon={<WalletCards className="h-5 w-5" />} tone="blue" /></div><Card className="mt-4"><div className="flex flex-col gap-3 border-b border-line px-4 pt-2 lg:flex-row lg:items-center lg:justify-between"><Tabs items={[{ key: 'output', label: '销项发票', badge: String(invoices.filter((invoice) => invoice.direction === '销项').length) }, { key: 'input', label: '进项发票', badge: String(invoices.filter((invoice) => invoice.direction === '进项').length) }]} value={tab} onChange={setTab} className="border-b-0" /><div className="flex gap-2 pb-2"><SearchInput className="w-[220px]" value={query} onChange={setQuery} /><Select className="w-[120px]"><option>全部状态</option><option>已开具</option><option>待审批</option><option>异常</option></Select></div></div><div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">发票号码</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">类型</th><th className="px-3 py-3">含税金额</th><th className="px-3 py-3">税额</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">开票日期</th><th className="px-3 py-3">开票人</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{filtered.map((invoice) => <tr key={invoice.id} className="table-row-hover"><td className="px-4 py-3 font-mono text-[10px] text-muted">{invoice.no}</td><td className="px-3 py-3 font-medium text-ink">{invoice.clientName}</td><td className="px-3 py-3 text-muted">{invoice.type}</td><td className="px-3 py-3 font-medium text-ink">{currency(invoice.amount)}</td><td className="px-3 py-3 text-muted">{currency(invoice.tax)}</td><td className="px-3 py-3"><StatusBadge>{invoice.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{invoice.date}</td><td className="px-3 py-3 text-muted">{invoice.owner}</td><td className="px-3 py-3"><button onClick={() => navigate(`/app/invoices/${invoice.id}`)} className="text-[10px] font-medium text-brand-600">详情</button>{invoice.status === '待审批' && <><span className="mx-1.5 text-slate-300">|</span><button onClick={() => approve(invoice)} className="text-[10px] text-emerald-600">批准</button></>}{(invoice.status === '已开具' || invoice.status === '异常') && <><span className="mx-1.5 text-slate-300">|</span><button onClick={() => redFlush(invoice)} className="text-[10px] text-red-500">红冲</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => voidInvoice(invoice)} className="text-[10px] text-slate-500">作废</button></>}</td></tr>)}</tbody></table></div>{filtered.length === 0 && <EmptyState icon={<ReceiptText className="h-5 w-5" />} title="暂无发票" description="调整筛选条件后再试。" />}</Card></div>
}

export function InvoiceSettings() {
  return <SettingsForm
    settingKey="ui:invoice-settings"
    title="开票偏好设置"
    description="开票方式、入口展示、无网办税账号隐藏和额度提醒；保存后写入租户设置。"
    items={[
      { label: '开票方式', value: '自定义开票方式' },
      { label: '入口展示', value: '单企业展示' },
      { label: '浏览器', value: '系统默认浏览器' },
      { label: '默认交付', value: '电子发票交付' },
      { label: '数电票服务', value: '适配器待配置商户号' },
    ]}
    toggles={[
      '单企业展示',
      '支持多企业展示',
      '无网办税账号企业隐藏发票开具',
      '本季发票金额 ≥ 25 万黄色提醒',
      '本季发票金额 ≥ 30 万红色提醒',
      '近 12 个月 ≥ 450 万黄色提醒',
      '近 12 个月 ≥ 500 万红色提醒',
    ]}
  />
}


export function InvoiceDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { invoices, updateInvoiceStatus, toast } = useAppStore()
  const [invoice, setInvoice] = useState<Invoice | null>(invoices.find((item) => item.id === id) || null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!id) return
    getInvoiceApi(id).then(setInvoice).catch((error) => toast({ title: '发票加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }, [id])

  const act = async (action: 'approve' | 'red' | 'void') => {
    if (!invoice) return
    setBusy(true)
    try {
      if (action === 'approve') await approveInvoiceApi(invoice.id)
      if (action === 'red') await redFlushInvoiceApi(invoice.id)
      if (action === 'void') await voidInvoiceApi(invoice.id)
      const nextStatus = action === 'approve' ? '已开具' : action === 'red' ? '已红冲' : '已作废'
      updateInvoiceStatus(invoice.id, nextStatus)
      setInvoice({ ...invoice, status: nextStatus })
      toast({ title: action === 'approve' ? '发票已批准开具' : action === 'red' ? '发票已红冲' : '发票已作废', description: invoice.no, tone: 'success' })
    } catch (error) {
      toast({ title: '操作失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }

  if (!invoice) return <div className="animate-fade-up"><PageHeader eyebrow="发票管理" title="发票详情" description="正在加载发票…" /><Card><div className="p-10 text-center text-xs text-muted">发票不存在或正在加载</div></Card></div>
  return <div className="animate-fade-up">
    <PageHeader eyebrow="发票管理" title={invoice.no} description={`${invoice.clientName} · ${invoice.type}`} actions={<button onClick={() => navigate('/app/invoices/manage')} className="h-9 rounded-lg border border-line bg-white px-3 text-xs text-muted">返回列表</button>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="含税金额" value={currency(invoice.amount)} hint={invoice.direction} icon={<ReceiptText className="h-5 w-5" />} />
      <StatCard label="税额" value={currency(invoice.tax)} hint={`税率 ${invoice.amount ? (invoice.tax / invoice.amount * 100).toFixed(1) : 0}%`} icon={<ShieldCheck className="h-5 w-5" />} tone="blue" />
      <StatCard label="状态" value={invoice.status} hint={invoice.date} icon={<CheckCircle2 className="h-5 w-5" />} tone={invoice.status === '已开具' ? 'green' : 'amber'} />
      <StatCard label="开票人" value={invoice.owner} hint={invoice.clientName} icon={<FileCheck2 className="h-5 w-5" />} tone="violet" />
    </div>
    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <Card><CardHeader title="发票信息" /><div className="grid gap-4 p-5 sm:grid-cols-2">{[['发票号码', invoice.no], ['客户', invoice.clientName], ['发票类型', invoice.type], ['方向', invoice.direction], ['含税金额', currency(invoice.amount)], ['税额', currency(invoice.tax)], ['开票日期', invoice.date], ['开票人', invoice.owner], ['状态', invoice.status]].map(([label, value]) => <div key={label}><div className="text-[10px] text-muted">{label}</div><div className="mt-1 text-xs font-medium text-ink">{value}</div></div>)}</div></Card>
      <Card><CardHeader title="发票操作" description="审批、红冲、作废与归档" /><div className="space-y-3 p-5">
        <button onClick={() => act('approve')} disabled={busy || invoice.status !== '待审批'} className="w-full rounded-lg bg-emerald-50 px-4 py-3 text-left text-xs font-medium text-emerald-700 disabled:opacity-50">批准并开具</button>
        <button onClick={() => act('red')} disabled={busy || !['已开具', '异常'].includes(invoice.status)} className="w-full rounded-lg bg-amber-50 px-4 py-3 text-left text-xs font-medium text-amber-700 disabled:opacity-50">红冲发票</button>
        <button onClick={() => act('void')} disabled={busy || !['待审批', '已开具', '异常'].includes(invoice.status)} className="w-full rounded-lg bg-red-50 px-4 py-3 text-left text-xs font-medium text-red-600 disabled:opacity-50">作废发票</button>
        <button onClick={() => navigate('/app/archive')} className="w-full rounded-lg border border-line px-4 py-3 text-left text-xs text-muted">查看归档资料</button>
      </div></Card>
    </div>
  </div>
}
