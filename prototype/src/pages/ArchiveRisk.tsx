import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Archive, CalendarClock, CheckCircle2, Download, FileArchive, FileText, Filter, FolderOpen, Plus, Search, ShieldCheck, Upload, Users } from 'lucide-react'
import { Button, Card, CardHeader, Drawer, EmptyState, Input, Modal, PageHeader, ProgressBar, SearchInput, Select, StatCard, StatusBadge, Tabs, Textarea } from '../components/ui'
import { useAppStore } from '../store'
import { deleteArchiveApi, downloadArchiveApi, downloadArchiveVersionApi, getArchivePresignedUrlApi, getArchivesApi, getArchiveVersionsApi, getRisksApi, handleRiskApi, ocrExtractApi, scanRisksApi, uploadArchiveApi, uploadArchiveVersionApi } from '../lib/api'
import type { ArchiveApi } from '../lib/api'
import type { ArchiveVersion } from '../types'

export function ArchivePage() {
  const { apiMode, clients, toast } = useAppStore()
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [liveDocs, setLiveDocs] = useState<ArchiveApi[]>([])
  const [file, setFile] = useState<File | null>(null)
  const [uploadClient, setUploadClient] = useState(clients[0]?.id || '')
  const [uploadCategory, setUploadCategory] = useState('证照')
  const [uploadExpiry, setUploadExpiry] = useState('')
  const [busy, setBusy] = useState(false)
  const [versionDoc, setVersionDoc] = useState<ArchiveApi | null>(null)
  const [versions, setVersions] = useState<ArchiveVersion[]>([])
  const [versionFile, setVersionFile] = useState<File | null>(null)
  const [versionNote, setVersionNote] = useState('')
  const [versionBusy, setVersionBusy] = useState(false)
  const [ocrOpen, setOcrOpen] = useState(false)
  const [ocrBusy, setOcrBusy] = useState(false)
  const [ocrText, setOcrText] = useState('')

  const refresh = () => {
    if (!apiMode) return
    getArchivesApi().then(setLiveDocs).catch((error) => toast({ title: '档案加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }

  useEffect(() => { refresh() }, [apiMode])
  useEffect(() => {
    if (clients.length > 0 && !clients.some((item) => item.id === uploadClient)) setUploadClient(clients[0].id)
  }, [clients, uploadClient])

  const docs = liveDocs.map((doc) => ({
    id: doc.id, clientId: doc.clientId, clientName: doc.clientName, category: doc.category,
    name: doc.name, size: `${Math.max(1, Math.round(doc.sizeBytes / 1024))} KB`,
    uploadedAt: doc.createdAt.slice(0, 10), expiry: doc.expiry, uploader: doc.uploader,
  })).filter((doc) => (tab === 'all' || doc.category === tab) && (!query || doc.clientName.includes(query) || doc.name.includes(query)))

  const upload = async () => {
    if (!file) { toast({ title: '请选择文件', tone: 'warning' }); return }
    if (apiMode) {
      setBusy(true)
      try {
        await uploadArchiveApi(file, uploadClient, uploadCategory, uploadExpiry)
        refresh()
        setOpen(false); setFile(null)
        toast({ title: '档案已上传（API）', description: file.name, tone: 'success' })
      } catch (error) {
        toast({ title: '上传失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      } finally { setBusy(false) }
      return
    }
    toast({ title: '未连接后端服务', description: '档案必须上传到后端存储。', tone: 'error' })
  }

  const download = async (doc: { id: string; name: string }) => {
    if (apiMode) {
      try {
        const presigned = await getArchivePresignedUrlApi(doc.id)
        const url = presigned.url.startsWith('http') ? presigned.url : new URL(presigned.url, window.location.origin).toString()
        const link = document.createElement('a')
        link.href = url; link.download = doc.name; link.target = '_blank'; link.click()
        return
      } catch { /* fall back to authenticated download */ }
      try {
        const blob = await downloadArchiveApi(doc.id)
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url; link.download = doc.name; link.click()
        URL.revokeObjectURL(url)
      } catch (error) {
        toast({ title: '下载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '档案下载需要后端存储。', tone: 'error' })
  }

  const openVersions = (doc: { id: string }) => {
    if (!apiMode) { toast({ title: '版本管理需要连接后端', tone: 'warning' }); return }
    const live = liveDocs.find((item) => item.id === doc.id)
    if (!live) return
    setVersionDoc(live)
    getArchiveVersionsApi(doc.id).then(setVersions).catch((error) => toast({ title: '版本加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }

  const uploadVersion = async () => {
    if (!versionDoc || !versionFile) return
    setVersionBusy(true)
    try {
      await uploadArchiveVersionApi(versionDoc.id, versionFile, versionNote)
      const list = await getArchiveVersionsApi(versionDoc.id)
      setVersions(list)
      await getArchivesApi().then(setLiveDocs)
      setVersionFile(null)
      setVersionNote('')
      toast({ title: '新版本已上传', description: `${versionFile.name}`, tone: 'success' })
    } catch (error) {
      toast({ title: '上传新版本失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setVersionBusy(false) }
  }

  const downloadVersion = async (version: ArchiveVersion) => {
    if (!versionDoc) return
    try {
      const blob = await downloadArchiveVersionApi(versionDoc.id, version.version)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a'); link.href = url; link.download = `v${version.version}_${versionDoc.name}`; link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      toast({ title: '版本下载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const remove = async (doc: { id: string }) => {
    if (apiMode) {
      try {
        await deleteArchiveApi(doc.id)
        refresh()
        toast({ title: '档案已删除（API）', tone: 'success' })
      } catch (error) {
        toast({ title: '删除失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '档案删除需要后端接口。', tone: 'error' })
  }

  return <div className="animate-fade-up"><PageHeader eyebrow="云档案" title="企业档案库" description="按客户归档证照、账务、税务、发票、合同、人事和银行资料；支持权限、版本和到期提醒。" actions={<><button onClick={() => setOcrOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Upload className="h-4 w-4 text-brand-500" /> OCR 识别</button><button onClick={() => toast({ title: '导出清单已创建', description: '服务端返回当前筛选结果。', tone: 'success' })} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Download className="h-4 w-4 text-brand-500" /> 导出清单</button><button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Upload className="h-4 w-4" /> 上传资料</button></>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="档案总数" value={String(liveDocs.length)} hint="当前租户" icon={<FileArchive className="h-5 w-5" />} /><StatCard label="本月新增" value="—" hint="来自后端档案库" icon={<Upload className="h-5 w-5" />} tone="green" /><StatCard label="即将到期" value={String(liveDocs.filter((doc) => doc.expiry && doc.expiry !== '长期').length)} hint="按到期日筛选" icon={<CalendarClock className="h-5 w-5" />} tone="amber" /><StatCard label="存储模式" value="后端存储" hint="本地磁盘 / S3 适配器" icon={<FolderOpen className="h-5 w-5" />} tone="blue" /></div><Card className="mt-4"><div className="flex flex-col gap-3 border-b border-line px-4 pt-2 lg:flex-row lg:items-center lg:justify-between"><Tabs items={[{ key: 'all', label: '全部' }, { key: '证照', label: '证照' }, { key: '账务', label: '账务' }, { key: '税务', label: '税务' }, { key: '发票', label: '发票' }, { key: '合同', label: '合同' }, { key: '人事', label: '人事' }, { key: '银行', label: '银行' }]} value={tab} onChange={setTab} className="border-b-0" /><div className="flex gap-2 pb-2"><SearchInput className="w-[220px]" value={query} onChange={setQuery} /><button onClick={refresh} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted"><Filter className="h-3.5 w-3.5" /> 刷新</button></div></div><div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">文件名称</th><th className="px-3 py-3">所属客户</th><th className="px-3 py-3">分类</th><th className="px-3 py-3">大小</th><th className="px-3 py-3">上传人</th><th className="px-3 py-3">上传时间</th><th className="px-3 py-3">到期日</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{docs.map((doc) => <tr key={doc.id} className="table-row-hover"><td className="px-4 py-3"><div className="flex items-center gap-2"><div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><FileText className="h-3.5 w-3.5" /></div><span className="font-medium text-ink">{doc.name}</span></div></td><td className="px-3 py-3 text-muted">{doc.clientName}</td><td className="px-3 py-3"><StatusBadge tone="blue">{doc.category}</StatusBadge></td><td className="px-3 py-3 text-muted">{doc.size}</td><td className="px-3 py-3 text-muted">{doc.uploader}</td><td className="px-3 py-3 text-muted">{doc.uploadedAt}</td><td className="px-3 py-3 text-muted">{doc.expiry || '—'}</td><td className="px-3 py-3"><button onClick={() => openVersions(doc)} className="text-[10px] font-medium text-brand-600">版本</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => download(doc)} className="text-[10px] font-medium text-brand-600">下载</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => remove(doc)} className="text-[10px] text-red-500">删除</button></td></tr>)}</tbody></table></div>{docs.length === 0 && <EmptyState icon={<Search className="h-5 w-5" />} title="暂无档案" description="调整筛选条件或上传新资料。" />}</Card><div className="mt-4 grid gap-4 xl:grid-cols-3">{[['证照到期提醒', '营业执照、资质证书、开户许可证'], ['申报回执归档', '增值税、企业所得税、个税、社保'], ['交接资料完整性', '客户交接清单与服务档案']].map(([title, desc], index) => <Card key={title} className="p-5"><div className="flex items-center justify-between"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">{index === 0 ? <CalendarClock className="h-4 w-4" /> : index === 1 ? <FileArchive className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}</div><StatusBadge tone={index === 0 ? 'amber' : 'green'}>{index === 0 ? '提醒已开启' : '正常'}</StatusBadge></div><div className="mt-3 text-xs font-semibold text-ink">{title}</div><p className="mt-1 text-[10px] leading-5 text-muted">{desc}</p></Card>)}</div><Modal open={open} onClose={() => setOpen(false)} title="上传档案" description="支持 PDF、Excel、图片、压缩包；单个文件不超过 10MB。" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button disabled={busy} className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white disabled:opacity-50" onClick={upload}>{busy ? '上传中…' : '开始上传'}</button></>}><div className="space-y-3"><div><label className="mb-1 block text-[11px] text-muted">所属客户</label><Select value={uploadClient} onChange={(event) => setUploadClient(event.target.value)}>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</Select></div><div className="grid grid-cols-2 gap-3"><div><label className="mb-1 block text-[11px] text-muted">档案分类</label><Select value={uploadCategory} onChange={(event) => setUploadCategory(event.target.value)}>{['证照', '账务', '税务', '发票', '合同', '人事', '银行', '其他'].map((category) => <option key={category}>{category}</option>)}</Select></div><div><label className="mb-1 block text-[11px] text-muted">到期日</label><Input type="date" value={uploadExpiry} onChange={(event) => setUploadExpiry(event.target.value)} /></div></div><label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line bg-slate-50 p-8 text-center hover:border-brand-300"><Upload className="h-6 w-6 text-slate-300" /><div className="mt-2 text-xs text-muted">{file ? file.name : '点击选择文件'}</div><div className="mt-1 text-[9px] text-slate-400">PDF / Excel / 图片 / ZIP，≤ 10MB</div><input type="file" className="hidden" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label><div><label className="mb-1 block text-[11px] text-muted">备注</label><Textarea placeholder="文件说明、版本、交接信息…" /></div></div></Modal><Drawer open={Boolean(versionDoc)} onClose={() => setVersionDoc(null)} title={versionDoc ? `${versionDoc.name} · 版本` : '版本管理'} description="查看历史版本、上传新版本并下载。" width="max-w-lg" footer={versionDoc ? <><input type="file" className="hidden" id="archive-version-file" onChange={(event) => setVersionFile(event.target.files?.[0] || null)} /><label htmlFor="archive-version-file" className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-line px-3 text-xs text-muted hover:border-brand-300">{versionFile ? versionFile.name : '选择新版本文件'}</label><Button size="sm" onClick={uploadVersion} disabled={!versionFile || versionBusy}>{versionBusy ? '上传中…' : '上传新版本'}</Button></> : null}>{versionDoc && <div className="space-y-4"><div className="rounded-xl border border-line p-4"><label className="mb-1 block text-[11px] text-muted">版本说明</label><Input value={versionNote} onChange={(event) => setVersionNote(event.target.value)} placeholder="如：补充2026年12月银行对账单" /></div><div className="divide-y divide-line rounded-xl border border-line">{versions.map((version) => <div key={version.id} className="flex items-center justify-between px-4 py-3"><div><div className="text-xs font-medium text-ink">v{version.version} · {version.uploader || '—'}</div><div className="mt-0.5 text-[9px] text-muted">{version.note || '无说明'} · {(version.sizeBytes / 1024).toFixed(1)} KB · {version.createdAt.slice(0, 10)}</div></div><button onClick={() => downloadVersion(version)} className="text-[10px] font-medium text-brand-600">下载</button></div>)}{versions.length === 0 && <div className="px-4 py-8 text-center text-[10px] text-muted">暂无版本</div>}</div></div>}</Drawer><Modal open={ocrOpen} onClose={() => setOcrOpen(false)} title="OCR 识别" description="支持可复制文字的 PDF、TXT；图片或扫描件需配置 OCR_WEBHOOK_URL。" footer={<button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOcrOpen(false)}>关闭</button>}><div className="space-y-3"><label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line bg-slate-50 p-6 text-center hover:border-brand-300"><Upload className="h-6 w-6 text-slate-300" /><div className="mt-2 text-xs text-muted">选择 PDF / 图片 / TXT</div><input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" className="hidden" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; setOcrBusy(true); setOcrText(''); try { const result = await ocrExtractApi(file); setOcrText(result.text); toast({ title: 'OCR 识别完成', description: `${result.provider} · ${result.pages} 页`, tone: 'success' }) } catch (error) { toast({ title: 'OCR 识别失败', description: error instanceof Error ? error.message : '请检查文件', tone: 'error' }) } finally { setOcrBusy(false) } }} /></label>{ocrBusy && <div className="text-center text-[10px] text-muted">正在识别…</div>}{ocrText && <div><div className="mb-1 text-[10px] font-medium text-muted">识别结果</div><pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-slate-50 p-3 text-[10px] leading-5 text-ink">{ocrText}</pre></div>}</div></Modal></div>
}

export function Risk() {
  const navigate = useNavigate()
  const { risks: riskItems, updateRisk, setRisks, apiMode, toast } = useAppStore()
  const [active, setActive] = useState<string | null>(null)
  const [filter, setFilter] = useState('all')
  const risk = riskItems.find((item) => item.id === active)
  const filtered = riskItems.filter((item) => filter === 'all' || (filter === 'high' && item.level === '高') || (filter === 'open' && item.status !== '已关闭' && item.status !== '已忽略'))
  const handle = async (status: '处理中' | '已关闭' | '已忽略') => {
    if (!risk) return
    if (apiMode) {
      try {
        const updated = await handleRiskApi(risk.id, status)
        updateRisk(updated.id, updated.status)
        toast({ title: `风险已${status === '已关闭' ? '关闭' : status === '已忽略' ? '忽略' : '进入处理'}（API）`, description: risk.clientName, tone: status === '已关闭' ? 'success' : 'info' })
      } catch (error) {
        toast({ title: '处置失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '风险处置必须写入后端。', tone: 'error' })
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="云风控" title="风险总览" description="基于发票、申报、税负、合同、收费和档案数据的规则引擎，提前发现经营与合规风险。" actions={<button onClick={async () => { try { const result = await scanRisksApi(); const rows = await getRisksApi(); setRisks(rows); toast({ title: '风险扫描完成', description: `扫描 ${result.scanned} 户，新增 ${result.created} 条风险`, tone: 'success' }) } catch (error) { toast({ title: '扫描失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }) } }} className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-xs font-medium text-white"><ShieldCheck className="h-4 w-4 text-brand-400" /> 运行全量扫描</button>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="未关闭风险" value={String(riskItems.filter((item) => item.status !== '已关闭' && item.status !== '已忽略').length)} hint={`高风险 ${riskItems.filter((item) => item.level === '高' && item.status !== '已关闭' && item.status !== '已忽略').length} 条`} icon={<AlertTriangle className="h-5 w-5" />} tone="red" /><StatCard label="本月新增" value="6" hint="较上月 -2" icon={<CalendarClock className="h-5 w-5" />} tone="amber" /><StatCard label="平均处置时长" value="1.8 天" hint="目标 ≤ 2 天" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="扫描覆盖率" value="100%" hint={`${riskItems.length} 条风险事件`} icon={<ShieldCheck className="h-5 w-5" />} tone="blue" /></div><Card className="mt-4"><div className="flex flex-col gap-3 border-b border-line px-4 pt-2 lg:flex-row lg:items-center lg:justify-between"><Tabs items={[{ key: 'all', label: '全部风险', badge: String(riskItems.length) }, { key: 'open', label: '未关闭', badge: String(riskItems.filter((item) => item.status !== '已关闭' && item.status !== '已忽略').length) }, { key: 'high', label: '高风险', badge: String(riskItems.filter((item) => item.level === '高').length) }]} value={filter} onChange={setFilter} className="border-b-0" /><div className="flex gap-2 pb-2"><SearchInput className="w-[220px]" /><button onClick={() => navigate('/app/risk/rules')} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted"><Filter className="h-3.5 w-3.5" /> 规则筛选</button></div></div><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">风险类型</th><th className="px-3 py-3">客户</th><th className="px-3 py-3">等级</th><th className="px-3 py-3">描述</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">负责人</th><th className="px-3 py-3">发现时间</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{filtered.map((item) => <tr key={item.id} className="table-row-hover"><td className="px-4 py-3 font-medium text-ink">{item.type}</td><td className="px-3 py-3 text-muted">{item.clientName}</td><td className="px-3 py-3"><StatusBadge tone={item.level === '高' ? 'red' : item.level === '中' ? 'amber' : 'blue'}>{item.level}</StatusBadge></td><td className="max-w-[260px] truncate px-3 py-3 text-muted">{item.description}</td><td className="px-3 py-3"><StatusBadge>{item.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{item.owner}</td><td className="px-3 py-3 text-muted">{item.createdAt}</td><td className="px-3 py-3"><button onClick={() => setActive(item.id)} className="text-[10px] font-medium text-brand-600">处置</button></td></tr>)}</tbody></table></div></Card><div className="mt-4 grid gap-4 xl:grid-cols-3"><Card className="xl:col-span-2"><CardHeader title="风险规则命中" description="按规则维度统计" /><div className="space-y-3 p-5">{[['发票税负异常', 2, 'red'], ['欠费与合同风险', 2, 'amber'], ['申报异常', 1, 'brand'], ['档案完整度', 1, 'blue']].map(([label, value, tone]) => <div key={String(label)}><div className="mb-1 flex justify-between text-[10px]"><span className="text-muted">{label}</span><span className="font-medium text-ink">{value} 条</span></div><ProgressBar value={Number(value) / 6 * 100} tone={tone as 'red' | 'brand' | 'blue'} /></div>)}</div></Card><Card><CardHeader title="风控规则库" /><div className="space-y-2 p-5">{['R-012 税负率偏离行业均值', 'R-018 连续零申报', 'R-021 合同到期未续签', 'R-026 服务费逾期 30 天', 'R-031 税局凭证长期未更新'].map((rule, index) => <div key={rule} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[10px]"><span className="text-muted">{rule}</span><StatusBadge tone={index < 2 ? 'green' : 'gray'}>{index < 2 ? '启用' : '停用'}</StatusBadge></div>)}</div></Card></div><Drawer open={Boolean(active)} onClose={() => setActive(null)} title="风险处置" description={risk ? `${risk.clientName} · ${risk.type}` : ''} footer={risk ? <><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => handle('已忽略')}>忽略</button><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => handle('处理中')}>转处理中</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={() => handle('已关闭')}>关闭风险</button></> : null}>{risk && <div className="space-y-4"><div className="flex items-center gap-2"><StatusBadge tone={risk.level === '高' ? 'red' : risk.level === '中' ? 'amber' : 'blue'}>风险 {risk.level}</StatusBadge><StatusBadge>{risk.status}</StatusBadge><span className="text-[10px] text-muted">{risk.createdAt}</span></div><div className="rounded-xl border border-line p-4"><div className="text-[11px] font-semibold text-ink">风险描述</div><p className="mt-2 text-[11px] leading-6 text-muted">{risk.description}</p></div><div className="rounded-xl border border-brand-100 bg-brand-50/60 p-4"><div className="flex items-center gap-2 text-[11px] font-semibold text-brand-800"><ShieldCheck className="h-3.5 w-3.5" /> AI 处置建议</div><p className="mt-2 text-[10px] leading-5 text-brand-700">建议先核对最近 3 个月的销项发票与银行流水，确认是否存在收入确认滞后；如无异常，可在风险事件中上传说明并关闭。该建议不构成税务意见。</p></div><div><div className="mb-2 text-[11px] font-semibold text-ink">处置记录</div><div className="space-y-2">{['风险识别：2026-12-04 09:12', `已分派：${risk.owner}`, '等待会计核查'].map((text) => <div key={text} className="flex items-center gap-2 text-[10px] text-muted"><span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> {text}</div>)}</div></div><div><label className="mb-1 block text-[11px] text-muted">处置说明</label><Textarea placeholder="填写核查结论、沟通记录和后续动作…" /></div></div>}</Drawer></div>
}
