import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { ReactNode } from 'react'
import {
  Building2, CheckCircle2, ChevronRight, FileText, Filter, MoreHorizontal, Plus,
  Search, ShieldCheck, Trash2, Upload, UserPlus, Users, WalletCards,
} from 'lucide-react'
import { Card, CardHeader, EmptyState, Input, Modal, PageHeader, ProgressBar, SearchInput, Select, StatCard, StatusBadge, Tabs, Textarea } from '../components/ui'
import { createClientApi, createContactApi, createCredentialApi, createShareholderApi, deleteClientApi, deleteContactApi, deleteCredentialApi, deleteShareholderApi, getArchivesApi, getBusinessProfileApi, getContactsApi, getCredentialsApi, getServiceProfileApi, getShareholdersApi, putBusinessProfileApi, putServiceProfileApi, requestChurnApi, revealCredentialApi, updateCredentialApi, uploadArchiveApi } from '../lib/api'
import type { CredentialApi } from '../lib/api'
import { useAppStore } from '../store'
import { currency } from '../lib/format'
import type { Client, ClientContact, Shareholder } from '../types'

export function Clients() {
  const navigate = useNavigate()
  const { clients: storeClients, addClient, updateClient, removeClient, apiMode, toast } = useAppStore()
  const [tab, setTab] = useState('active')
  const [query, setQuery] = useState('')
  const [type, setType] = useState('全部')
  const [level, setLevel] = useState('全部')
  const [addOpen, setAddOpen] = useState(false)
  const [batchOpen, setBatchOpen] = useState(false)
  const [importing, setImporting] = useState(false)
  const [manageClient, setManageClient] = useState<Client | null>(null)
  const [form, setForm] = useState({ name: '', taxNo: '', taxpayerType: '一般纳税人', industry: '批发零售', region: '邯郸市·丛台区', contact: '', phone: '' })
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => storeClients.filter((client) => {
    const matchTab = tab === 'active' ? client.status === '服务中' : tab === 'churn' ? client.status === '流失预警' : client.status === '已流失'
    const matchQuery = !query || client.name.includes(query) || client.taxNo.includes(query) || client.contact.includes(query)
    const matchType = type === '全部' || client.taxpayerType === type
    const matchLevel = level === '全部' || client.level === level
    return matchTab && matchQuery && matchType && matchLevel
  }), [storeClients, tab, query, type, level])
  const pageSize = 10
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const submit = async () => {
    if (!form.name.trim()) { toast({ title: '请填写企业名称', tone: 'warning' }); return }
    if (apiMode) {
      try {
        const created = await createClientApi({ name: form.name, taxNo: form.taxNo, taxpayerType: form.taxpayerType, industry: form.industry, region: form.region, contact: form.contact, phone: form.phone })
        addClient(created)
        setAddOpen(false)
        setForm({ name: '', taxNo: '', taxpayerType: '一般纳税人', industry: '批发零售', region: '邯郸市·丛台区', contact: '', phone: '' })
        toast({ title: '客户已创建（API）', description: `${created.name} 已写入后端。`, tone: 'success' })
      } catch (error) {
        toast({ title: '创建客户失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    const client: Client = {
      id: `c${Date.now()}`,
      name: form.name,
      taxNo: form.taxNo || '待补充',
      taxpayerType: form.taxpayerType as Client['taxpayerType'],
      industry: form.industry,
      region: form.region,
      advisor: '张敏',
      level: 'B',
      status: '服务中',
      contact: form.contact || '待补充',
      phone: form.phone || '待补充',
      tags: ['新客户'],
      completeness: 32,
      contractCount: 0,
      monthlyFee: 0,
      outstanding: 0,
      credentialCount: 0,
      lastLogin: '—',
      createdAt: '2026-12-05',
    }
    addClient(client)
    setAddOpen(false)
    setForm({ name: '', taxNo: '', taxpayerType: '一般纳税人', industry: '批发零售', region: '邯郸市·丛台区', contact: '', phone: '' })
    toast({ title: '客户已创建', description: `${client.name} 已进入服务中客户列表。`, tone: 'success' })
  }

  const importCsv = async (file: File) => {
    setImporting(true)
    try {
      const text = await file.text()
      const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
      const start = lines[0]?.toLowerCase().includes('name') || lines[0]?.includes('企业名称') ? 1 : 0
      let created = 0
      for (const line of lines.slice(start)) {
        const [name, taxNo = '', taxpayerType = '一般纳税人', industry = '批发零售', region = '邯郸市·丛台区', contact = '', phone = ''] = line.split(',').map((value) => value.trim())
        if (!name) continue
        const client = await createClientApi({ name, taxNo, taxpayerType, industry, region, contact, phone })
        addClient(client)
        created += 1
      }
      setBatchOpen(false)
      toast({ title: '批量导入完成', description: `成功创建 ${created} 户客户`, tone: 'success' })
    } catch (error) {
      toast({ title: '批量导入失败', description: error instanceof Error ? error.message : '请检查 CSV 格式', tone: 'error' })
    } finally { setImporting(false) }
  }

  const manageChurn = async (client: Client) => {
    try {
      const updated = await requestChurnApi(client.id)
      updateClient(updated)
      setManageClient(null)
      toast({ title: '已发起流失审核', description: client.name, tone: 'info' })
    } catch (error) {
      toast({ title: '发起失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const remove = async (client: Client) => {
    try {
      await deleteClientApi(client.id)
      removeClient(client.id)
      setManageClient(null)
      toast({ title: '客户已移入回收站', description: client.name, tone: 'success' })
    } catch (error) {
      toast({ title: '删除失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="客户管理" title="我的客户" description="统一管理客户 360、服务档案、合同、收费与代理关系。" actions={<><button onClick={() => setBatchOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink hover:border-brand-300"><UserPlus className="h-4 w-4 text-brand-500" /> 批量导入</button><button onClick={() => setAddOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white hover:bg-brand-600"><Plus className="h-4 w-4" /> 新增客户</button></>} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="服务中客户" value={String(storeClients.filter((client) => client.status === '服务中').length)} hint="来自后端客户库" icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="流失预警" value={String(storeClients.filter((client) => client.status === '流失预警').length)} hint="按客户状态统计" icon={<ShieldCheck className="h-5 w-5" />} tone="red" />
        <StatCard label="服务档案均完整度" value={`${storeClients.length ? Math.round(storeClients.reduce((sum, client) => sum + client.completeness, 0) / storeClients.length) : 0}%`} hint="目标 ≥ 85%" icon={<FileText className="h-5 w-5" />} tone="blue" />
        <StatCard label="月度服务费" value={currency(storeClients.reduce((sum, client) => sum + Number(client.monthlyFee || 0), 0), 0)} hint={`${storeClients.length} 户合计`} icon={<WalletCards className="h-5 w-5" />} tone="green" />
      </div>

      <Card className="mt-4">
        <div className="flex flex-col gap-3 border-b border-line px-4 pt-2 lg:flex-row lg:items-center lg:justify-between">
          <Tabs items={[{ key: 'active', label: '服务中客户', badge: String(storeClients.filter((client) => client.status === '服务中').length) }, { key: 'churn', label: '流失预警', badge: String(storeClients.filter((client) => client.status === '流失预警').length) }, { key: 'lost', label: '已流失' }]} value={tab} onChange={setTab} className="border-b-0" />
          <div className="flex flex-wrap items-center gap-2 pb-2">
            <SearchInput className="w-[230px]" value={query} onChange={setQuery} />
            <Select className="w-[130px]" value={type} onChange={(event) => setType(event.target.value)}><option>全部</option><option>一般纳税人</option><option>小规模纳税人</option></Select>
            <Select className="w-[110px]" value={level} onChange={(event) => setLevel(event.target.value)}><option>全部</option><option>A</option><option>B</option><option>C</option></Select>
            <button onClick={() => { setQuery(''); setType('全部'); setLevel('全部'); setPage(1) }} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted hover:border-brand-300"><Filter className="h-3.5 w-3.5" /> 重置筛选</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-xs">
            <thead className="bg-slate-50/80 text-[10px] font-medium text-muted">
              <tr><th className="w-10 px-4 py-3"><input type="checkbox" /></th><th className="px-3 py-3">企业名称 / 税号</th><th className="px-3 py-3">企业性质</th><th className="px-3 py-3">所属行业</th><th className="px-3 py-3">服务顾问</th><th className="px-3 py-3">等级</th><th className="px-3 py-3">档案完整度</th><th className="px-3 py-3">应收未收</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {paged.map((client) => (
                <tr key={client.id} className="table-row-hover cursor-pointer" onClick={() => navigate(`/app/clients/${client.id}`)}>
                  <td className="px-4 py-3" onClick={(event) => event.stopPropagation()}><input type="checkbox" /></td>
                  <td className="px-3 py-3"><div className="flex items-center gap-2"><div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-[10px] font-semibold text-brand-600">{client.name.slice(0, 1)}</div><div><div className="font-medium text-ink">{client.name}</div><div className="mt-0.5 text-[9px] text-muted">{client.taxNo} · {client.region}</div></div></div></td>
                  <td className="px-3 py-3"><StatusBadge tone={client.taxpayerType === '一般纳税人' ? 'violet' : 'gray'}>{client.taxpayerType}</StatusBadge></td>
                  <td className="px-3 py-3 text-muted">{client.industry}</td>
                  <td className="px-3 py-3 text-muted">{client.advisor}</td>
                  <td className="px-3 py-3"><span className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-semibold ${client.level === 'A' ? 'bg-brand-50 text-brand-600' : client.level === 'B' ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>{client.level}</span></td>
                  <td className="px-3 py-3"><div className="flex items-center gap-2"><ProgressBar value={client.completeness} className="w-16" tone={client.completeness < 55 ? 'red' : client.completeness < 80 ? 'brand' : 'green'} /><span className="w-7 text-[10px] text-muted">{client.completeness}%</span></div></td>
                  <td className="px-3 py-3 font-medium text-ink">{client.outstanding ? <span className="text-red-500">{currency(client.outstanding)}</span> : <span className="text-muted">—</span>}</td>
                  <td className="px-3 py-3"><StatusBadge>{client.status}</StatusBadge></td>
                  <td className="px-3 py-3" onClick={(event) => event.stopPropagation()}><div className="flex items-center gap-1"><button className="rounded-md px-2 py-1 text-[10px] font-medium text-brand-600 hover:bg-brand-50" onClick={() => navigate(`/app/clients/${client.id}`)}>查看</button><button onClick={() => setManageClient(client)} title="更多操作" aria-label="更多操作" className="rounded-md p-1.5 text-muted hover:bg-slate-100"><MoreHorizontal className="h-3.5 w-3.5" /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <EmptyState icon={<Search className="h-5 w-5" />} title="没有匹配的客户" description="调整搜索关键词或筛选条件后再试。" />}
        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[10px] text-muted"><span>共 {filtered.length} 条记录 · 第 {currentPage} / {pageCount} 页</span><div className="flex items-center gap-1"><button onClick={() => setPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1} className="rounded border border-line px-2 py-1 disabled:opacity-40">上一页</button><button disabled className="rounded bg-brand-500 px-2 py-1 text-white">{currentPage}</button><button onClick={() => setPage(Math.min(pageCount, currentPage + 1))} disabled={currentPage === pageCount} className="rounded border border-line px-2 py-1 disabled:opacity-40">下一页</button></div></div>
      </Card>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="新增客户" description="创建客户 360 基础档案；后续可补充联系人、股东、证照与密码管理。" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setAddOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={submit}>保存并继续</button></>}>
        <div className="space-y-4">
          <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-3 text-[11px] leading-5 text-brand-800"><ShieldCheck className="mr-1 inline h-3.5 w-3.5" /> 服务端不会校验真实工商信息；真实系统将接入工商/税务数据源并提供 OCR 识别。</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-[11px] font-medium text-muted">企业名称 *</label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="请输入企业名称" /></div>
            <div><label className="mb-1 block text-[11px] font-medium text-muted">统一社会信用代码</label><Input value={form.taxNo} onChange={(event) => setForm({ ...form, taxNo: event.target.value })} placeholder="请输入税号" /></div>
            <div><label className="mb-1 block text-[11px] font-medium text-muted">企业性质 *</label><Select value={form.taxpayerType} onChange={(event) => setForm({ ...form, taxpayerType: event.target.value })}><option>一般纳税人</option><option>小规模纳税人</option></Select></div>
            <div><label className="mb-1 block text-[11px] font-medium text-muted">所属行业</label><Select value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value })}><option>批发零售</option><option>智能制造</option><option>信息技术</option><option>建筑装饰</option><option>餐饮服务</option><option>教育培训</option><option>交通运输</option></Select></div>
            <div><label className="mb-1 block text-[11px] font-medium text-muted">联系人</label><Input value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} placeholder="联系人姓名" /></div>
            <div><label className="mb-1 block text-[11px] font-medium text-muted">联系电话</label><Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="手机号" /></div>
          </div>
          <div><label className="mb-1 block text-[11px] font-medium text-muted">所属地区</label><div className="grid grid-cols-3 gap-2"><Select value="河北省" disabled><option>河北省</option></Select><Select value="邯郸市" disabled><option>邯郸市</option></Select><Select value={form.region} onChange={(event) => setForm({ ...form, region: event.target.value })}><option>邯郸市·丛台区</option><option>邯郸市·邯山区</option><option>邯郸市·复兴区</option><option>石家庄市·桥西区</option></Select></div></div>
          <div><label className="mb-1 block text-[11px] font-medium text-muted">备注</label><Textarea placeholder="客户特殊要求、服务范围、交接事项…" /></div>
        </div>
      </Modal>
      <Modal open={batchOpen} onClose={() => setBatchOpen(false)} title="批量导入客户" description="CSV 列顺序：企业名称,税号,纳税人类型,行业,地区,联系人,电话。第一行可为表头。" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setBatchOpen(false)}>取消</button><span className="text-[10px] text-muted">{importing ? '正在导入…' : '选择文件后自动导入'}</span></>}>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line bg-slate-50 p-8 text-center hover:border-brand-300">
          <Upload className="h-6 w-6 text-slate-300" />
          <div className="mt-2 text-xs text-muted">点击选择 CSV 文件</div>
          <div className="mt-1 text-[9px] text-slate-400">示例：邯郸某某科技有限公司,91130402XXXX,小规模纳税人,批发零售,邯郸市·丛台区,王伟,13800000000</div>
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importCsv(file) }} />
        </label>
      </Modal>
      <Modal open={Boolean(manageClient)} onClose={() => setManageClient(null)} title="客户操作" description={manageClient?.name || ''} footer={<button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setManageClient(null)}>关闭</button>}>
        {manageClient && <div className="space-y-2">
          <button onClick={() => { navigate(`/app/clients/${manageClient.id}`); setManageClient(null) }} className="flex w-full items-center justify-between rounded-lg border border-line px-4 py-3 text-left text-xs text-ink hover:bg-slate-50">查看客户 360 <ChevronRight className="h-4 w-4 text-muted" /></button>
          <button onClick={() => manageChurn(manageClient)} className="flex w-full items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-left text-xs text-amber-800 hover:bg-amber-100">发起流失审核 <ChevronRight className="h-4 w-4" /></button>
          <button onClick={() => remove(manageClient)} className="flex w-full items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-left text-xs text-red-700 hover:bg-red-100">移入回收站 <Trash2 className="h-4 w-4" /></button>
        </div>}
      </Modal>
    </div>
  )
}

export function ClientDetail() {
  const { id = 'c1' } = useParams()
  const { clients: storeClients, contracts: storeContracts, risks: storeRisks, apiMode, toast } = useAppStore()
  const client = storeClients.find((item) => item.id === id) || {
    id, name: '客户加载中…', taxNo: '—', taxpayerType: '一般纳税人', industry: '—', region: '—', advisor: '—', level: 'C', status: '服务中', contact: '—', phone: '—', tags: [], completeness: 0, contractCount: 0, monthlyFee: 0, outstanding: 0, credentialCount: 0, lastLogin: '—', createdAt: '—',
  } as Client
  const navigate = useNavigate()
  const [tab, setTab] = useState('basic')
  const [liveCredentials, setLiveCredentials] = useState<CredentialApi[]>([])
  const [revealed, setRevealed] = useState<Record<string, { account: string; password: string }>>({})
  const [credentialOpen, setCredentialOpen] = useState(false)
  const [credentialEdit, setCredentialEdit] = useState<{ id: string; bizType: string; loginMode: string; identity: string; status: string } | null>(null)
  const [credentialForm, setCredentialForm] = useState({ bizType: '通用账户', loginMode: '企业登录', identity: '法定代表人', account: '', password: '', status: '启用' })
  const [contacts, setContacts] = useState<ClientContact[]>([])
  const [shareholders, setShareholders] = useState<Shareholder[]>([])
  const [contactOpen, setContactOpen] = useState(false)
  const [shareholderOpen, setShareholderOpen] = useState(false)
  const [contactForm, setContactForm] = useState({ name: '', phone: '', title: '', email: '', isDefault: false })
  const [shareholderForm, setShareholderForm] = useState({ name: '', shareholderType: '个人', idType: '身份证', idNo: '', contribution: '0', shareRatio: '0', isBeneficiary: false })
  const clientContracts = storeContracts.filter((contract) => contract.clientId === client.id)
  const [clientDocs, setClientDocs] = useState<{ id: string; name: string; category: string; uploader: string; createdAt: string }[]>([])
  const [businessData, setBusinessData] = useState<Record<string, string>>({})
  const [businessSaving, setBusinessSaving] = useState(false)
  const [serviceData, setServiceData] = useState<Record<string, string>>({})
  const [serviceCompleteness, setServiceCompleteness] = useState(0)
  const [serviceSaving, setServiceSaving] = useState(false)
  const tabs = [
    { key: 'basic', label: '基本信息' }, { key: 'agency', label: '代理信息' }, { key: 'contacts', label: '联系人' },
    { key: 'shareholders', label: '股东信息' }, { key: 'files', label: '企业附件' }, { key: 'credentials', label: '密码管理' },
    { key: 'contracts', label: '合同管理' }, { key: 'service', label: '服务档案' },
  ]
  useEffect(() => {
    if (!apiMode || tab !== 'contacts') return
    getContactsApi(client.id).then(setContacts).catch(() => setContacts([]))
  }, [apiMode, tab, client.id])

  useEffect(() => {
    if (!apiMode || tab !== 'shareholders') return
    getShareholdersApi(client.id).then(setShareholders).catch(() => setShareholders([]))
  }, [apiMode, tab, client.id])

  const refreshCredentials = () => {
    getCredentialsApi(client.id).then(setLiveCredentials).catch((error) => toast({ title: '密码配置加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }

  const prepareCredential = (credential?: { id: string; bizType: string; loginMode: string; identity: string; status: string }) => {
    setCredentialEdit(credential || null)
    setCredentialForm(credential ? {
      bizType: credential.bizType, loginMode: credential.loginMode, identity: credential.identity,
      account: '', password: '', status: credential.status,
    } : { bizType: '通用账户', loginMode: '企业登录', identity: '法定代表人', account: '', password: '', status: '启用' })
    setCredentialOpen(true)
  }

  const saveCredential = async () => {
    if (!credentialEdit && (!credentialForm.account || !credentialForm.password)) {
      toast({ title: '新增配置需要账号和密码', tone: 'warning' }); return
    }
    try {
      if (credentialEdit) {
        const payload: Record<string, unknown> = { bizType: credentialForm.bizType, loginMode: credentialForm.loginMode, identity: credentialForm.identity, status: credentialForm.status }
        if (credentialForm.account) payload.account = credentialForm.account
        if (credentialForm.password) payload.password = credentialForm.password
        await updateCredentialApi(credentialEdit.id, payload)
      } else {
        await createCredentialApi(client.id, credentialForm)
      }
      refreshCredentials()
      setCredentialOpen(false)
      toast({ title: credentialEdit ? '登录配置已更新' : '登录配置已新增', description: '敏感字段已加密保存', tone: 'success' })
    } catch (error) {
      toast({ title: '保存失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const removeCredential = async (credential: { id: string; bizType: string }) => {
    try {
      await deleteCredentialApi(credential.id)
      setLiveCredentials((items) => items.filter((item) => item.id !== credential.id))
      toast({ title: '登录配置已删除', description: credential.bizType, tone: 'success' })
    } catch (error) {
      toast({ title: '删除失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  useEffect(() => {
    if (!apiMode || tab !== 'basic') return
    getBusinessProfileApi(client.id).then((profile) => setBusinessData(profile.data || {})).catch(() => {})
  }, [apiMode, tab, client.id])

  const saveBusinessProfile = async () => {
    setBusinessSaving(true)
    try {
      await putBusinessProfileApi(client.id, businessData)
      toast({ title: '工商/银行信息已保存', description: client.name, tone: 'success' })
    } catch (error) {
      toast({ title: '保存失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusinessSaving(false) }
  }

  useEffect(() => {
    if (!apiMode || tab !== 'service') return
    getServiceProfileApi(client.id).then((profile) => { setServiceData(profile.data || {}); setServiceCompleteness(profile.completeness) }).catch(() => {})
  }, [apiMode, tab, client.id])

  const saveServiceProfile = async () => {
    setServiceSaving(true)
    try {
      const profile = await putServiceProfileApi(client.id, serviceData)
      setServiceCompleteness(profile.completeness)
      toast({ title: '服务档案已保存', description: `完整度 ${profile.completeness}%`, tone: 'success' })
    } catch (error) {
      toast({ title: '服务档案保存失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setServiceSaving(false) }
  }

  useEffect(() => {
    if (!apiMode || tab !== 'credentials') return
    getCredentialsApi(client.id)
      .then(setLiveCredentials)
      .catch((error) => toast({ title: '密码配置加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }, [apiMode, tab, client.id, toast])

  const refreshDocs = () => {
    if (!apiMode || !client.id) return
    getArchivesApi().then((rows) => setClientDocs(rows.filter((row) => row.clientId === client.id).map((row) => ({ id: row.id, name: row.name, category: row.category, uploader: row.uploader, createdAt: row.createdAt })))).catch(() => setClientDocs([]))
  }
  useEffect(() => {
    if (tab === 'files') refreshDocs()
  }, [apiMode, tab, client.id])

  const displayCredentials = liveCredentials.map((credential) => ({
    id: credential.id, bizType: credential.bizType, loginMode: credential.loginMode,
    identity: credential.identity, account: credential.accountMasked,
    passwordMasked: '••••••••', status: credential.status,
  }))

  const addContact = async () => {
    if (!contactForm.name.trim()) { toast({ title: '请填写联系人姓名', tone: 'warning' }); return }
    if (apiMode) {
      try {
        const created = await createContactApi(client.id, contactForm)
        setContacts((items) => [...items, created])
        setContactOpen(false)
        setContactForm({ name: '', phone: '', title: '', email: '', isDefault: false })
        toast({ title: '联系人已新增', tone: 'success' })
      } catch (error) {
        toast({ title: '新增联系人失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    setContacts((items) => [...items, { id: `cc-${Date.now()}`, clientId: client.id, ...contactForm }])
    setContactOpen(false)
  }

  const addShareholder = async () => {
    if (!shareholderForm.name.trim()) { toast({ title: '请填写股东名称', tone: 'warning' }); return }
    const payload = { ...shareholderForm, contribution: Number(shareholderForm.contribution), shareRatio: Number(shareholderForm.shareRatio) }
    if (apiMode) {
      try {
        const created = await createShareholderApi(client.id, payload)
        setShareholders((items) => [...items, created])
        setShareholderOpen(false)
        toast({ title: '股东已新增', tone: 'success' })
      } catch (error) {
        toast({ title: '新增股东失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    setShareholders((items) => [...items, { id: `sh-${Date.now()}`, clientId: client.id, name: shareholderForm.name, shareholderType: shareholderForm.shareholderType, idType: shareholderForm.idType, idNoMasked: '****', contribution: Number(shareholderForm.contribution), shareRatio: Number(shareholderForm.shareRatio), isBeneficiary: shareholderForm.isBeneficiary }])
    setShareholderOpen(false)
  }

  const reveal = async (credentialId: string) => {
    if (revealed[credentialId]) {
      setRevealed((items) => {
        const next = { ...items }
        delete next[credentialId]
        return next
      })
      return
    }
    if (apiMode) {
      try {
        const data = await revealCredentialApi(credentialId)
        setRevealed((items) => ({ ...items, [credentialId]: data }))
        toast({ title: '敏感字段查看已记录（API）', description: '该操作已写入后端审计日志。', tone: 'info' })
      } catch (error) {
        toast({ title: '无法查看明文', description: error instanceof Error ? error.message : '当前角色无权限', tone: 'warning' })
      }
      return
    }
    toast({ title: '当前未连接后端', description: '敏感字段仅允许通过后端审计接口查看。', tone: 'warning' })
  }

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="客户 360" title={client.name} description={`${client.taxNo} · ${client.industry} · ${client.region}`} actions={<><button onClick={() => navigate('/app/clients')} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs text-muted hover:border-brand-300">返回列表</button><button onClick={() => navigate('/app/support')} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><FileText className="h-4 w-4" /> 发起服务工单</button></>} meta={<><StatusBadge>{client.status}</StatusBadge><StatusBadge tone={client.taxpayerType === '一般纳税人' ? 'violet' : 'gray'}>{client.taxpayerType}</StatusBadge><span>服务顾问：{client.advisor}</span><span>·</span><span>客户等级：{client.level}</span><span>·</span><span>建档 {client.createdAt}</span></>} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4"><div className="text-[10px] text-muted">服务档案完整度</div><div className="mt-2 flex items-end justify-between"><span className="text-2xl font-semibold text-ink">{client.completeness}%</span><span className="text-[10px] text-brand-600">待补 {Math.max(0, 100 - client.completeness)}%</span></div><ProgressBar value={client.completeness} className="mt-2" tone={client.completeness < 55 ? 'red' : 'brand'} /></Card>
        <Card className="p-4"><div className="text-[10px] text-muted">月度服务费</div><div className="mt-2 text-2xl font-semibold text-ink">{currency(client.monthlyFee)}</div><div className="mt-1 text-[10px] text-muted">合同 {client.contractCount} 份 · 欠费 {currency(client.outstanding)}</div></Card>
        <Card className="p-4"><div className="text-[10px] text-muted">登录凭证</div><div className="mt-2 text-2xl font-semibold text-ink">{client.credentialCount}</div><div className="mt-1 text-[10px] text-muted">最近使用：{client.lastLogin}</div></Card>
        <Card className="p-4"><div className="text-[10px] text-muted">风险与待办</div><div className="mt-2 flex items-center gap-3"><span className="text-2xl font-semibold text-ink">{storeRisks.filter((risk) => risk.clientId === client.id && risk.status !== '已关闭' && risk.status !== '已忽略').length}</span><StatusBadge tone="red">高 {storeRisks.filter((risk) => risk.clientId === client.id && risk.level === '高' && risk.status !== '已关闭' && risk.status !== '已忽略').length}</StatusBadge><StatusBadge tone="amber">中 {storeRisks.filter((risk) => risk.clientId === client.id && risk.level === '中' && risk.status !== '已关闭' && risk.status !== '已忽略').length}</StatusBadge></div><div className="mt-1 text-[10px] text-muted">来自当前租户风险事件</div></Card>
      </div>

      <Card>
        <Tabs items={tabs} value={tab} onChange={setTab} className="px-5" />
        <div className="p-5">
          {tab === 'basic' && <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-5">
              <div><h4 className="mb-2 text-xs font-semibold text-ink">基本信息</h4><div className="grid gap-x-6 gap-y-3 rounded-xl border border-line p-4 sm:grid-cols-2"><Field label="企业名称" value={client.name} /><Field label="企业税号" value={client.taxNo} /><Field label="企业性质" value={client.taxpayerType} /><Field label="所属行业" value={client.industry} /><Field label="所属地区" value={client.region} /><Field label="法定代表人" value={client.contact} /></div></div>
              <div><div className="mb-2 flex items-center justify-between"><h4 className="text-xs font-semibold text-ink">工商 / 银行信息</h4><button onClick={saveBusinessProfile} disabled={businessSaving} className="h-8 rounded-lg bg-brand-500 px-3 text-[10px] font-medium text-white disabled:opacity-60">{businessSaving ? '保存中…' : '保存工商/银行信息'}</button></div><div className="grid gap-x-6 gap-y-3 rounded-xl border border-line p-4 sm:grid-cols-2">{[['registrationType','登记注册类型'],['registeredCapital','注册资本'],['paidCapital','实缴资本'],['establishedDate','成立日期'],['registrationAuthority','登记机关'],['registeredAddress','注册地址'],['businessScope','经营范围'],['legalRepresentative','法定代表人'],['bankName','开户银行'],['bankAccount','开户账号']].map(([key, label]) => <div key={key}><label className="mb-1 block text-[10px] text-muted">{label}</label><Input value={businessData[key] || ''} onChange={(event) => setBusinessData({ ...businessData, [key]: event.target.value })} placeholder={key === 'establishedDate' ? 'YYYY-MM-DD' : '请输入'} /></div>)}</div></div>
            </div>
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-50 p-4"><div className="text-[11px] font-semibold text-ink">服务档案完整度</div><div className="mt-3 flex items-center gap-3"><div className="text-3xl font-semibold text-brand-600">{client.completeness}%</div><div className="flex-1"><ProgressBar value={client.completeness} /></div></div><div className="mt-3 space-y-2 text-[10px] text-muted"><div className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-emerald-500" /> 基础工商信息已完善</div><div className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-emerald-500" /> 联系人已维护</div><div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border border-amber-400" /> 银行对账要求未填写</div><div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border border-amber-400" /> 发票核定票种未填写</div></div><button onClick={() => setTab('service')} className="mt-3 text-[10px] font-medium text-brand-600">去完善服务档案 →</button></div>
              <div className="rounded-xl border border-line p-4"><div className="text-[11px] font-semibold text-ink">代理关系</div><div className="mt-3 space-y-2"><Field label="服务顾问" value={client.advisor} compact /><Field label="记账会计" value="待分配" compact /><Field label="报税会计" value="待分配" compact /><Field label="开票员" value="待分配" compact /><Field label="合同负责人" value={client.advisor} compact /></div></div>
              <div className="rounded-xl border border-red-100 bg-red-50/60 p-4"><div className="flex items-center gap-2 text-[11px] font-semibold text-red-700"><ShieldCheck className="h-3.5 w-3.5" /> 风险提示</div><p className="mt-2 text-[10px] leading-5 text-red-600">{storeRisks.find((risk) => risk.clientId === client.id && risk.status !== '已关闭' && risk.status !== '已忽略')?.description || '当前没有未关闭风险。'}</p><button onClick={() => navigate('/app/risk')} className="mt-2 text-[10px] font-medium text-red-700">查看风险详情 →</button></div>
            </div>
          </div>}
          {tab === 'agency' && <div className="grid gap-6 lg:grid-cols-2"><div className="rounded-xl border border-line p-5"><h4 className="text-xs font-semibold text-ink">客户分级与标签</h4><div className="mt-4 grid gap-3 sm:grid-cols-2"><Field label="客户等级" value={client.level} /><Field label="客户标签" value={client.tags.join('、')} /><Field label="服务顾问" value={client.advisor} /><Field label="客户来源" value="老客户转介绍" /></div></div><div className="rounded-xl border border-line p-5"><h4 className="text-xs font-semibold text-ink">岗位分配</h4><div className="mt-4 grid gap-3 sm:grid-cols-2">{['服务顾问', '开票员', '记账会计', '报税会计', '合同负责人', '收费负责人', '其他岗位'].map((label, index) => <Field key={label} label={label} value={['张敏', '孙悦', '张敏', '王磊', '张敏', '李强', '—'][index]} />)}</div></div></div>}
          {tab === 'contacts' && <div><div className="mb-3 flex items-center justify-between"><h4 className="text-xs font-semibold text-ink">联系人</h4><button onClick={() => setContactOpen(true)} className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-50 px-3 text-[11px] font-medium text-brand-700"><Plus className="h-3 w-3" /> 新增联系人</button></div><div className="overflow-hidden rounded-xl border border-line"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-2.5">姓名</th><th className="px-4 py-2.5">电话</th><th className="px-4 py-2.5">职位</th><th className="px-4 py-2.5">邮箱</th><th className="px-4 py-2.5">默认联系人</th><th className="px-4 py-2.5">操作</th></tr></thead><tbody className="divide-y divide-line">{contacts.map((contact) => <tr key={contact.id}><td className="px-4 py-3 font-medium text-ink">{contact.name}</td><td className="px-4 py-3 text-muted">{contact.phone || '—'}</td><td className="px-4 py-3 text-muted">{contact.title || '—'}</td><td className="px-4 py-3 text-muted">{contact.email || '—'}</td><td className="px-4 py-3">{contact.isDefault ? <StatusBadge tone="green">默认</StatusBadge> : <span className="text-muted">—</span>}</td><td className="px-4 py-3"><button onClick={async () => { if (apiMode) { await deleteContactApi(contact.id); } setContacts((items) => items.filter((item) => item.id !== contact.id)) }} className="text-[10px] text-red-500">删除</button></td></tr>)}{contacts.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">暂无联系人</td></tr>}</tbody></table></div><Modal open={contactOpen} onClose={() => setContactOpen(false)} title="新增联系人" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setContactOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={addContact}>保存</button></>}><div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] text-muted">姓名 *</label><Input value={contactForm.name} onChange={(event) => setContactForm({ ...contactForm, name: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">电话</label><Input value={contactForm.phone} onChange={(event) => setContactForm({ ...contactForm, phone: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">职位</label><Input value={contactForm.title} onChange={(event) => setContactForm({ ...contactForm, title: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">邮箱</label><Input value={contactForm.email} onChange={(event) => setContactForm({ ...contactForm, email: event.target.value })} /></div></div><label className="mt-3 flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={contactForm.isDefault} onChange={(event) => setContactForm({ ...contactForm, isDefault: event.target.checked })} /> 设为默认联系人</label></Modal></div>}
          {tab === 'shareholders' && <div><div className="mb-3 flex items-center justify-between"><h4 className="text-xs font-semibold text-ink">股东信息</h4><button onClick={() => setShareholderOpen(true)} className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-50 px-3 text-[11px] font-medium text-brand-700"><Plus className="h-3 w-3" /> 新增股东</button></div><div className="overflow-hidden rounded-xl border border-line"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-2.5">股东名称</th><th className="px-4 py-2.5">股东类型</th><th className="px-4 py-2.5">证件号码</th><th className="px-4 py-2.5">认缴出资额</th><th className="px-4 py-2.5">持股比例</th><th className="px-4 py-2.5">最终受益人</th><th className="px-4 py-2.5">操作</th></tr></thead><tbody className="divide-y divide-line">{shareholders.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium text-ink">{row.name}</td><td className="px-4 py-3 text-muted">{row.shareholderType}</td><td className="px-4 py-3 text-muted">{row.idNoMasked}</td><td className="px-4 py-3 text-muted">{currency(row.contribution)}</td><td className="px-4 py-3 text-muted">{row.shareRatio}%</td><td className="px-4 py-3">{row.isBeneficiary ? <StatusBadge tone="green">是</StatusBadge> : <span className="text-muted">否</span>}</td><td className="px-4 py-3"><button onClick={async () => { if (apiMode) { await deleteShareholderApi(row.id); } setShareholders((items) => items.filter((item) => item.id !== row.id)) }} className="text-[10px] text-red-500">删除</button></td></tr>)}{shareholders.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-muted">暂无股东信息</td></tr>}</tbody></table></div><Modal open={shareholderOpen} onClose={() => setShareholderOpen(false)} title="新增股东" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setShareholderOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={addShareholder}>保存</button></>}><div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] text-muted">股东名称 *</label><Input value={shareholderForm.name} onChange={(event) => setShareholderForm({ ...shareholderForm, name: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">股东类型</label><Select value={shareholderForm.shareholderType} onChange={(event) => setShareholderForm({ ...shareholderForm, shareholderType: event.target.value })}><option>个人</option><option>企业</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">证件类型</label><Select value={shareholderForm.idType} onChange={(event) => setShareholderForm({ ...shareholderForm, idType: event.target.value })}><option>身份证</option><option>统一社会信用代码</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">证件号码</label><Input value={shareholderForm.idNo} onChange={(event) => setShareholderForm({ ...shareholderForm, idNo: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">认缴出资额</label><Input type="number" value={shareholderForm.contribution} onChange={(event) => setShareholderForm({ ...shareholderForm, contribution: event.target.value })} /></div><div><label className="mb-1 block text-[11px] text-muted">持股比例 %</label><Input type="number" value={shareholderForm.shareRatio} onChange={(event) => setShareholderForm({ ...shareholderForm, shareRatio: event.target.value })} /></div></div><label className="mt-3 flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={shareholderForm.isBeneficiary} onChange={(event) => setShareholderForm({ ...shareholderForm, isBeneficiary: event.target.checked })} /> 最终受益人</label></Modal></div>}
          {tab === 'files' && <div className="grid gap-4 lg:grid-cols-3"><FileUpload title="证件附件" category="证照" clientId={client.id} count={clientDocs.filter((doc) => doc.category === '证照').length} onUploaded={refreshDocs} /><FileUpload title="电子发票" category="发票" clientId={client.id} count={clientDocs.filter((doc) => doc.category === '发票').length} onUploaded={refreshDocs} /><FileUpload title="其他附件" category="其他" clientId={client.id} count={clientDocs.filter((doc) => !['证照', '发票'].includes(doc.category)).length} onUploaded={refreshDocs} /></div>}
          {tab === 'credentials' && <div><div className="mb-3 flex items-center justify-between gap-3"><div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-5 text-amber-800"><ShieldCheck className="mr-1 inline h-3.5 w-3.5" /> 敏感字段使用租户级加密保险库。查看明文需要字段级权限，并写入审计日志；短信验证码一次性使用。明文由后端解密并记录审计。</div><button onClick={() => prepareCredential()} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-brand-500 px-3 text-[11px] font-medium text-white"><Plus className="h-3 w-3" /> 新增登录配置</button></div><div className="overflow-hidden rounded-xl border border-line"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-2.5">业务类型</th><th className="px-4 py-2.5">登录方式</th><th className="px-4 py-2.5">登录身份</th><th className="px-4 py-2.5">登录账号</th><th className="px-4 py-2.5">密码</th><th className="px-4 py-2.5">状态</th><th className="px-4 py-2.5">操作</th></tr></thead><tbody className="divide-y divide-line">{displayCredentials.map((credential) => <tr key={credential.id}><td className="px-4 py-3 font-medium text-ink">{credential.bizType}</td><td className="px-4 py-3 text-muted">{credential.loginMode}</td><td className="px-4 py-3 text-muted">{credential.identity}</td><td className="px-4 py-3 text-muted">{revealed[credential.id]?.account || credential.account}</td><td className="px-4 py-3"><span className="font-mono text-[11px]">{revealed[credential.id]?.password || credential.passwordMasked}</span></td><td className="px-4 py-3"><StatusBadge>{credential.status}</StatusBadge></td><td className="px-4 py-3"><button onClick={() => reveal(credential.id)} className="text-[10px] font-medium text-brand-600">{revealed[credential.id] ? '隐藏' : '查看'}</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => prepareCredential(credential)} className="text-[10px] text-muted">编辑</button><span className="mx-1.5 text-slate-300">|</span><button onClick={() => removeCredential(credential)} className="text-[10px] text-red-500">删除</button></td></tr>)}{displayCredentials.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-muted">暂无登录配置</td></tr>}</tbody></table></div></div>}
          {tab === 'contracts' && <div><div className="mb-3 flex items-center justify-between"><h4 className="text-xs font-semibold text-ink">合同管理</h4><Link to="/app/contracts" className="text-[11px] font-medium text-brand-600">新增合同</Link></div><div className="overflow-hidden rounded-xl border border-line"><table className="w-full min-w-[720px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-2.5">合同编号</th><th className="px-4 py-2.5">服务内容</th><th className="px-4 py-2.5">合同金额</th><th className="px-4 py-2.5">已收</th><th className="px-4 py-2.5">状态</th><th className="px-4 py-2.5">到期日</th></tr></thead><tbody className="divide-y divide-line">{clientContracts.map((contract) => <tr key={contract.id}><td className="px-4 py-3 font-medium text-ink">{contract.no}</td><td className="px-4 py-3 text-muted">{contract.service}</td><td className="px-4 py-3 text-muted">{currency(contract.amount)}</td><td className="px-4 py-3 text-muted">{currency(contract.received)}</td><td className="px-4 py-3"><StatusBadge>{contract.status}</StatusBadge></td><td className="px-4 py-3 text-muted">{contract.endDate}</td></tr>)}{clientContracts.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">暂无合同</td></tr>}</tbody></table></div></div>}
          {tab === 'service' && <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-line bg-white p-4">
              <div><h4 className="text-xs font-semibold text-ink">服务档案完整度</h4><p className="mt-1 text-[10px] text-muted">保存后同步写入客户主档完整度</p></div>
              <div className="flex items-center gap-3"><div className="text-2xl font-semibold text-brand-600">{serviceCompleteness}%</div><button onClick={saveServiceProfile} disabled={serviceSaving} className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white disabled:opacity-60">{serviceSaving ? '保存中…' : '保存服务档案'}</button></div>
            </div>
            {[
              { title: '基础信息', keys: [['industry','所属行业'],['actualAddress','实际经营地址'],['mainContact','主要接口人'],['sealLocation','公章存放'],['licenseLocation','证照存放'],['handoverStatus','资料移交情况'],['businessAccount','工商账号'],['cloudAccount','云厅账号'],['specialRequirements','客户特殊要求'],['abnormalNotes','异常事项记录'],['otherNotes','其他备忘事项']] },
              { title: '财务处理信息', keys: [['warehouseCheck','仓库核对要求'],['bankCheck','银行往来核对要求'],['specialAccounting','特殊账务处理要求'],['otherFinance','财务其他备忘事项']] },
              { title: '税务处理信息', keys: [['differentialTax','是否差额征收'],['socialRequirement','社保申报要求'],['iitRequirement','个税申报要求'],['specialTax','特殊税务处理要求'],['taxBureau','税务所属分局'],['taxOfficer','税务专管员及联系电话']] },
              { title: '票据处理信息', keys: [['invoiceTypes','发票核定票种'],['needAgencyInvoice','是否需要代开票'],['handoverMethod','票据交接方式'],['invoiceRequirement','开票要求'],['otherInvoice','票据处理其他备忘事项']] },
            ].map((group) => <div key={group.title} className="rounded-xl border border-line p-5"><h4 className="text-xs font-semibold text-ink">{group.title}</h4><div className="mt-3 grid gap-3 sm:grid-cols-2">{group.keys.map(([key, label]) => <div key={key}><label className="mb-1 block text-[10px] text-muted">{label}</label><Input value={serviceData[key] || ''} onChange={(event) => setServiceData({ ...serviceData, [key]: event.target.value })} placeholder="请输入" /></div>)}</div></div>)}
          </div>}
        </div>
      </Card>
      <Modal open={credentialOpen} onClose={() => setCredentialOpen(false)} title={credentialEdit ? '编辑登录配置' : '新增登录配置'} description="账号和密码会使用租户级密钥加密保存；编辑时留空表示不修改原值。" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setCredentialOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={saveCredential}>保存</button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-[11px] text-muted">业务类型</label><Select value={credentialForm.bizType} onChange={(event) => setCredentialForm({ ...credentialForm, bizType: event.target.value })}><option>通用账户</option><option>申报业务</option><option>记账业务</option><option>个税申报</option><option>工商年报</option></Select></div>
          <div><label className="mb-1 block text-[11px] text-muted">登录方式</label><Select value={credentialForm.loginMode} onChange={(event) => setCredentialForm({ ...credentialForm, loginMode: event.target.value })}><option>企业登录</option><option>代理登录</option><option>申报密码登录</option><option>普通登录</option></Select></div>
          <div><label className="mb-1 block text-[11px] text-muted">登录身份</label><Input value={credentialForm.identity} onChange={(event) => setCredentialForm({ ...credentialForm, identity: event.target.value })} /></div>
          <div><label className="mb-1 block text-[11px] text-muted">状态</label><Select value={credentialForm.status} onChange={(event) => setCredentialForm({ ...credentialForm, status: event.target.value })}><option>启用</option><option>停用</option></Select></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">登录账号</label><Input value={credentialForm.account} onChange={(event) => setCredentialForm({ ...credentialForm, account: event.target.value })} placeholder={credentialEdit ? '留空则不修改' : '请输入登录账号'} /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">登录密码</label><Input type="password" value={credentialForm.password} onChange={(event) => setCredentialForm({ ...credentialForm, password: event.target.value })} placeholder={credentialEdit ? '留空则不修改' : '请输入登录密码'} /></div>
        </div>
      </Modal>
    </div>
  )
}

function Field({ label, value, compact }: { label: string; value: ReactNode; compact?: boolean }) {
  return <div className={compact ? 'flex items-center justify-between gap-3' : ''}><div className="text-[10px] text-muted">{label}</div><div className={compact ? 'text-[11px] font-medium text-ink' : 'mt-1 text-xs font-medium text-ink'}>{value}</div></div>
}

function FileUpload({ title, count, category, clientId, onUploaded }: { title: string; count: number; category: string; clientId: string; onUploaded: () => void }) {
  const { toast } = useAppStore()
  const [busy, setBusy] = useState(false)
  const upload = async (file: File) => {
    setBusy(true)
    try {
      await uploadArchiveApi(file, clientId, category, '')
      onUploaded()
      toast({ title: '附件已上传', description: `${title} · ${file.name}`, tone: 'success' })
    } catch (error) {
      toast({ title: '上传失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }
  return <div className="rounded-xl border border-line p-4"><div className="flex items-center justify-between"><h4 className="text-xs font-semibold text-ink">{title}</h4><label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-brand-50 px-2 text-[10px] font-medium text-brand-700"><Upload className="h-3 w-3" /> {busy ? '上传中…' : '上传'}<input type="file" className="hidden" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file) }} /></label></div><div className="mt-3 flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-slate-50 text-center"><Upload className="mb-2 h-5 w-5 text-slate-300" /><div className="text-[10px] text-muted">已上传 {count} 个文件</div><div className="mt-1 text-[9px] text-slate-400">支持 PDF、Excel、图片，单个 ≤ 10MB</div></div></div>
}

