import { useEffect, useState } from 'react'
import { Boxes, CheckCircle2, FileSpreadsheet, Plus, RefreshCw, Upload, WalletCards } from 'lucide-react'
import { Card, CardHeader, EmptyState, Input, Modal, PageHeader, Select, StatCard, StatusBadge, Textarea } from '../components/ui'
import { useAppStore } from '../store'
import { currency } from '../lib/format'
import { createBankStatementApi, createInventoryItemApi, createInventoryMovementApi, getBankStatementsApi, getInventoryItemsApi, matchBankStatementApi, type BankStatementApi, type InventoryItemApi } from '../lib/api'

export function InventoryPage() {
  const { clients, toast } = useAppStore()
  const [items, setItems] = useState<InventoryItemApi[]>([])
  const [open, setOpen] = useState(false)
  const [movementItem, setMovementItem] = useState<InventoryItemApi | null>(null)
  const [direction, setDirection] = useState<'in' | 'out'>('in')
  const [form, setForm] = useState({ clientId: '', sku: '', name: '', unit: '个', quantity: '0', unitCost: '0' })
  const [moveForm, setMoveForm] = useState({ quantity: '1', unitCost: '0', date: '2026-12-07', note: '' })

  const refresh = () => getInventoryItemsApi().then(setItems).catch((error) => toast({ title: '存货加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  useEffect(() => { refresh() }, [])
  useEffect(() => { if (!form.clientId && clients[0]) setForm((value) => ({ ...value, clientId: clients[0].id })) }, [clients, form.clientId])

  const create = async () => {
    if (!form.clientId || !form.name) { toast({ title: '请选择客户并填写存货名称', tone: 'warning' }); return }
    try {
      const item = await createInventoryItemApi({ clientId: form.clientId, sku: form.sku, name: form.name, unit: form.unit, quantity: Number(form.quantity), unitCost: Number(form.unitCost) })
      setItems((rows) => [item, ...rows])
      setOpen(false)
      toast({ title: '存货档案已创建', description: item.name, tone: 'success' })
    } catch (error) {
      toast({ title: '创建失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const openMovement = (item: InventoryItemApi, dir: 'in' | 'out') => {
    setMovementItem(item); setDirection(dir); setMoveForm({ quantity: '1', unitCost: String(item.unitCost || 0), date: '2026-12-07', note: '' })
  }

  const saveMovement = async () => {
    if (!movementItem) return
    try {
      await createInventoryMovementApi(movementItem.id, { direction, quantity: Number(moveForm.quantity), unitCost: Number(moveForm.unitCost), date: moveForm.date, note: moveForm.note })
      await refresh()
      setMovementItem(null)
      toast({ title: direction === 'in' ? '入库已登记' : '出库已登记', description: `${movementItem.name} · ${moveForm.quantity}${movementItem.unit}`, tone: 'success' })
    } catch (error) {
      toast({ title: '登记失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const totalAmount = items.reduce((sum, item) => sum + item.amount, 0)
  return <div className="animate-fade-up">
    <PageHeader eyebrow="记账与会计" title="库存成本" description="加权平均法核算库存；入库/出库自动更新数量、单位成本和金额。" actions={<><button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><RefreshCw className="h-4 w-4 text-brand-500" /> 刷新</button><button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Plus className="h-4 w-4" /> 新增存货</button></>} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="存货品种" value={String(items.length)} hint="当前租户" icon={<Boxes className="h-5 w-5" />} /><StatCard label="库存金额" value={currency(totalAmount)} hint="加权平均成本" icon={<WalletCards className="h-5 w-5" />} tone="green" /><StatCard label="低于安全库存" value="0" hint="按存货档案扩展" icon={<CheckCircle2 className="h-5 w-5" />} tone="amber" /></div>
    <Card className="mt-4"><CardHeader title="存货列表" description="数量、单位成本、金额实时计算" /><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">存货名称</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">SKU</th><th className="px-3 py-3">数量</th><th className="px-3 py-3">单位成本</th><th className="px-3 py-3">金额</th><th className="px-3 py-3">方法</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{items.map((item) => <tr key={item.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{item.name}</td><td className="px-3 py-3 text-muted">{item.clientName}</td><td className="px-3 py-3 text-muted">{item.sku || '—'}</td><td className="px-3 py-3 text-muted">{item.quantity} {item.unit}</td><td className="px-3 py-3 text-muted">{currency(item.unitCost)}</td><td className="px-3 py-3 font-medium text-ink">{currency(item.amount)}</td><td className="px-3 py-3"><StatusBadge tone="blue">加权平均</StatusBadge></td><td className="px-3 py-3"><button onClick={() => openMovement(item, 'in')} className="text-[10px] font-medium text-emerald-600">入库</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => openMovement(item, 'out')} className="text-[10px] text-amber-600">出库</button></td></tr>)}</tbody></table></div>{items.length === 0 && <EmptyState icon={<Boxes className="h-5 w-5" />} title="暂无存货" description="新增存货后开始入库/出库。" />}</Card>
    <Modal open={open} onClose={() => setOpen(false)} title="新增存货" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={create}>保存</button></>}><div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">客户 *</label><Select value={form.clientId} onChange={(event) => setForm({ ...form, clientId: event.target.value })}>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</Select></div><div><label className="mb-1 block text-[11px] text-muted">存货名称 *</label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">SKU</label><Input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">单位</label><Input value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">期初数量</label><Input type="number" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">期初单位成本</label><Input type="number" value={form.unitCost} onChange={(event) => setForm({ ...form, unitCost: event.target.value })} /></div></div></Modal>
    <Modal open={Boolean(movementItem)} onClose={() => setMovementItem(null)} title={direction === 'in' ? '存货入库' : '存货出库'} description={movementItem?.name || ''} footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setMovementItem(null)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={saveMovement}>登记</button></>}><div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] text-muted">数量</label><Input type="number" value={moveForm.quantity} onChange={(event) => setMoveForm({ ...moveForm, quantity: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">单位成本</label><Input type="number" value={moveForm.unitCost} onChange={(event) => setMoveForm({ ...moveForm, unitCost: event.target.value })} disabled={direction === 'out'} /></div><div><label className="mb-1 block text-[11px] text-muted">日期</label><Input type="date" value={moveForm.date} onChange={(event) => setMoveForm({ ...moveForm, date: event.target.value })} /></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">备注</label><Textarea value={moveForm.note} onChange={(event) => setMoveForm({ ...moveForm, note: event.target.value })} /></div></div></Modal>
  </div>
}

export function BankStatementsPage() {
  const { clients, toast } = useAppStore()
  const [rows, setRows] = useState<BankStatementApi[]>([])
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ clientId: '', accountName: '', accountNo: '', period: '2026-12', filename: '' })
  const [csv, setCsv] = useState('date,amount,direction,counterparty,summary\n2026-12-05,1200,收入,伟鸿贸易,服务费回款')
  const refresh = () => getBankStatementsApi().then(setRows).catch((error) => toast({ title: '银行流水加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  useEffect(() => { refresh() }, [])
  useEffect(() => { if (!form.clientId && clients[0]) setForm((value) => ({ ...value, clientId: clients[0].id })) }, [clients, form.clientId])

  const create = async () => {
    if (!form.clientId) { toast({ title: '请选择客户', tone: 'warning' }); return }
    const lines = csv.split(/\r?\n/).filter(Boolean)
    const headers = lines[0].split(',').map((item) => item.trim())
    const data = lines.slice(1).map((line) => {
      const cells = line.split(',').map((item) => item.trim())
      const row: Record<string, unknown> = {}
      headers.forEach((header, index) => { row[header] = cells[index] || '' })
      row.amount = Number(row.amount || 0)
      row.matched = false
      return row
    })
    try {
      const created = await createBankStatementApi({ ...form, rows: data })
      setRows((items) => [created, ...items])
      setOpen(false)
      toast({ title: '银行流水已导入', description: `${data.length} 条`, tone: 'success' })
    } catch (error) {
      toast({ title: '导入失败', description: error instanceof Error ? error.message : '请检查 CSV', tone: 'error' })
    }
  }
  const match = async (row: BankStatementApi) => {
    try {
      const updated = await matchBankStatementApi(row.id)
      setRows((items) => items.map((item) => item.id === row.id ? updated : item))
      toast({ title: '银行流水已匹配', description: `匹配 ${updated.matchedCount} 条`, tone: 'success' })
    } catch (error) {
      toast({ title: '匹配失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  return <div className="animate-fade-up">
    <PageHeader eyebrow="记账与会计" title="银行流水" description="导入银行流水 CSV，按金额自动匹配应收并生成收款记录。" actions={<button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Upload className="h-4 w-4" /> 导入流水</button>} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="流水批次" value={String(rows.length)} hint="当前租户" icon={<FileSpreadsheet className="h-5 w-5" />} /><StatCard label="已匹配批次" value={String(rows.filter((row) => row.status === '已匹配').length)} hint="自动生成收款" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="待匹配" value={String(rows.filter((row) => row.status !== '已匹配').length)} hint="需要人工核对" icon={<WalletCards className="h-5 w-5" />} tone="amber" /></div>
    <Card className="mt-4"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">客户</th><th className="px-3 py-3">账户</th><th className="px-3 py-3">期间</th><th className="px-3 py-3">文件</th><th className="px-3 py-3">流水条数</th><th className="px-3 py-3">已匹配</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.accountName || '—'}<div className="text-[9px]">{row.accountNo}</div></td><td className="px-3 py-3 text-muted">{row.period}</td><td className="px-3 py-3 text-muted">{row.filename || '—'}</td><td className="px-3 py-3 text-muted">{row.rows.length}</td><td className="px-3 py-3 text-muted">{row.matchedCount}</td><td className="px-3 py-3"><StatusBadge tone={row.status === '已匹配' ? 'green' : row.status === '部分匹配' ? 'amber' : 'gray'}>{row.status}</StatusBadge></td><td className="px-3 py-3"><button onClick={() => match(row)} className="text-[10px] font-medium text-brand-600">自动匹配</button></td></tr>)}</tbody></table></div>{rows.length === 0 && <EmptyState icon={<FileSpreadsheet className="h-5 w-5" />} title="暂无银行流水" description="导入 CSV 后开始自动对账。" />}</Card>
    <Modal open={open} onClose={() => setOpen(false)} title="导入银行流水" description="CSV 列：date,amount,direction,counterparty,summary" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={create}>导入并保存</button></>}><div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">客户</label><Select value={form.clientId} onChange={(event) => setForm({ ...form, clientId: event.target.value })}>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</Select></div><div><label className="mb-1 block text-[11px] text-muted">开户名</label><Input value={form.accountName} onChange={(event) => setForm({ ...form, accountName: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">账号</label><Input value={form.accountNo} onChange={(event) => setForm({ ...form, accountNo: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">期间</label><Input value={form.period} onChange={(event) => setForm({ ...form, period: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">文件名</label><Input value={form.filename} onChange={(event) => setForm({ ...form, filename: event.target.value })} /></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">CSV 内容</label><Textarea value={csv} onChange={(event) => setCsv(event.target.value)} className="min-h-40 font-mono" /></div></div></Modal>
  </div>
}
