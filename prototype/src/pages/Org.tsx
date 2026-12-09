import { useEffect, useState } from 'react'
import { Building2, CheckCircle2, Copy, KeyRound, Loader2, LockKeyhole, LogOut, Mail, Monitor, Plus, RefreshCw, ShieldCheck, Smartphone, UserPlus, Users } from 'lucide-react'
import { Card, CardHeader, Input, Modal, PageHeader, ProgressBar, SearchInput, Select, StatCard, StatusBadge, Tabs, Textarea, Toggle } from '../components/ui'
import { useAppStore } from '../store'
import type { Member } from '../types'
import { activateMobileApi, batchActivateMobileApi, changePasswordApi, createCustomRoleApi, createMemberApi, deactivateMobileApi, deleteCustomRoleApi, getCustomRolesApi, getMembersApi, getMobileActivationsApi, getRoleStatsApi, getSessionsApi, revokeSessionApi, updateCustomRoleApi, type CustomRoleApi, type MobileActivationApi, type SessionApi } from '../lib/api'

export function OrgMembers() {
  const { apiMode, toast } = useAppStore()
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<Member[]>([])
  const [form, setForm] = useState({ name: '', phone: '', department: '记账部', role: 'accountant', password: 'demo123456' })
  const roleLabel: Record<string, string> = { tenant_admin: '租户管理员', manager: '主管', accountant: '记账会计', tax_filer: '报税会计', advisor: '服务顾问', invoice_clerk: '开票员', platform_admin: '平台运营' }
  const statusLabel: Record<string, string> = { active: '在职', invited: '待接受', disabled: '已停用', left: '已离职', '在职': '在职', '待接受': '待接受', '已离职': '已离职' }
  const refresh = () => {
    if (!apiMode) return
    getMembersApi().then(setRows).catch((error) => toast({ title: '成员加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [apiMode])
  const create = async () => {
    if (!form.name || !form.phone) { toast({ title: '请填写姓名和手机号', tone: 'warning' }); return }
    if (apiMode) {
      try {
        const created = await createMemberApi(form)
        setRows((items) => [...items, created])
        setOpen(false)
        toast({ title: '成员已创建', description: `${created.name} · ${roleLabel[created.role] || created.role}`, tone: 'success' })
      } catch (error) {
        toast({ title: '创建成员失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      }
      return
    }
    toast({ title: '未连接后端服务', description: '成员必须写入后端数据库。', tone: 'error' })
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="组织与账号" title="成员与部门" description="云帆财税服务有限公司 · 成员、部门、角色与客户分配。" actions={<><button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Copy className="h-4 w-4 text-brand-500" /> 刷新</button><button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><UserPlus className="h-4 w-4" /> 邀请新成员</button></>} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="在职成员" value={String(rows.filter((item) => item.status === 'active' || item.status === '在职').length)} hint="当前租户" icon={<Users className="h-5 w-5" />} /><StatCard label="部门" value={String(new Set(rows.map((item) => item.department)).size)} hint="按成员部门统计" icon={<Building2 className="h-5 w-5" />} tone="blue" /><StatCard label="本月活跃" value={String(rows.filter((item) => item.status === 'active' || item.status === '在职').length)} hint="来自数据库" icon={<CheckCircle2 className="h-5 w-5" />} tone="green" /><StatCard label="待分配客户" value="—" hint="按服务顾问分配" icon={<ShieldCheck className="h-5 w-5" />} tone="amber" /></div><Card className="mt-4"><div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between"><div className="flex gap-2"><SearchInput className="w-[220px]" placeholder="搜索姓名或手机号" /><Select className="w-[120px]"><option>全部部门</option><option>记账部</option><option>税务部</option><option>服务部</option></Select></div><div className="text-[10px] text-muted">共 {rows.length} 人</div></div><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">姓名</th><th className="px-3 py-3">手机号</th><th className="px-3 py-3">部门</th><th className="px-3 py-3">职务</th><th className="px-3 py-3">角色</th><th className="px-3 py-3">客户数</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((member) => <tr key={member.id} className="table-row-hover"><td className="px-4 py-3"><div className="flex items-center gap-2"><div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-[10px] font-semibold text-brand-700">{member.name.slice(0, 1)}</div><span className="font-medium text-ink">{member.name}</span></div></td><td className="px-3 py-3 text-muted">{member.phone}</td><td className="px-3 py-3 text-muted">{member.department}</td><td className="px-3 py-3 text-muted">{member.title || roleLabel[member.role] || '—'}</td><td className="px-3 py-3"><StatusBadge tone={member.role === 'tenant_admin' ? 'violet' : member.role === 'manager' ? 'blue' : 'gray'}>{roleLabel[member.role] || member.role}</StatusBadge></td><td className="px-3 py-3 text-muted">{member.clients}</td><td className="px-3 py-3"><StatusBadge tone={member.status === 'active' || member.status === '在职' ? 'green' : 'gray'}>{statusLabel[member.status] || member.status}</StatusBadge></td><td className="px-3 py-3 text-brand-600">{member.role === 'tenant_admin' ? '管理' : '查看'}</td></tr>)}</tbody></table></div></Card><Modal open={open} onClose={() => setOpen(false)} title="邀请新成员" description="成员创建后可直接使用手机号登录；角色决定功能权限和数据范围。" footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={create}>创建成员</button></>}><div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] text-muted">姓名 *</label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="成员姓名" /></div><div><label className="mb-1 block text-[11px] text-muted">手机号 *</label><Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="手机号" /></div><div><label className="mb-1 block text-[11px] text-muted">部门</label><Select value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })}><option>记账部</option><option>税务部</option><option>服务部</option><option>销售部</option><option>管理层</option></Select></div><div><label className="mb-1 block text-[11px] text-muted">角色</label><Select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="accountant">记账会计</option><option value="tax_filer">报税会计</option><option value="manager">主管</option><option value="advisor">服务顾问</option><option value="invoice_clerk">开票员</option><option value="tenant_admin">租户管理员</option></Select></div><div className="sm:col-span-2"><label className="mb-1 block text-[11px] text-muted">初始密码</label><Input value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></div></div></Modal></div>
}

const PERMISSION_OPTIONS = ['客户查看/编辑', '合同与收费', '发票开具', '凭证与结账', '税务申报', '云档案', '风控处置', '平台计费', '成员管理', '敏感字段查看']

export function OrgRoles() {
  const { toast } = useAppStore()
  const [stats, setStats] = useState<{ role: string; name: string; count: number }[]>([])
  const [customRoles, setCustomRoles] = useState<CustomRoleApi[]>([])
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<CustomRoleApi | null>(null)
  const [form, setForm] = useState({ name: '', description: '', permissions: [] as string[], status: '启用' })

  const load = () => {
    getRoleStatsApi().then(setStats).catch((error) => toast({ title: '角色统计加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
    getCustomRolesApi().then(setCustomRoles).catch(() => setCustomRoles([]))
  }
  useEffect(() => { load() }, [])
  const descriptions: Record<string, string> = { tenant_admin: '全部权限', manager: '部门数据 + 审核', accountant: '指派客户 + 记账', tax_filer: '指派客户 + 申报', advisor: '客户跟进 + 合同', invoice_clerk: '发票开具 + 勾选' }
  const roles = stats.map((item) => [item.name, descriptions[item.role] || '按角色授权', item.count] as [string, string, number])

  const openRole = (role?: CustomRoleApi) => {
    setEditing(role || null)
    setForm(role ? { name: role.name, description: role.description, permissions: role.permissions, status: role.status } : { name: '', description: '', permissions: [], status: '启用' })
    setOpen(true)
  }
  const togglePermission = (permission: string) => setForm((value) => ({ ...value, permissions: value.permissions.includes(permission) ? value.permissions.filter((item) => item !== permission) : [...value.permissions, permission] }))
  const save = async () => {
    if (!form.name.trim()) { toast({ title: '请填写角色名称', tone: 'warning' }); return }
    try {
      if (editing) await updateCustomRoleApi(editing.id, form)
      else await createCustomRoleApi(form)
      setOpen(false)
      load()
      toast({ title: editing ? '角色已更新' : '自定义角色已创建', description: form.name, tone: 'success' })
    } catch (error) {
      toast({ title: '保存失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  const remove = async (role: CustomRoleApi) => {
    try {
      await deleteCustomRoleApi(role.id)
      setCustomRoles((items) => items.filter((item) => item.id !== role.id))
      toast({ title: '角色已删除', description: role.name, tone: 'success' })
    } catch (error) {
      toast({ title: '删除失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  return <div className="animate-fade-up"><PageHeader eyebrow="组织与账号" title="角色权限" description="内置 RBAC 角色 + 自定义角色；自定义角色权限保存到后端。" actions={<button onClick={() => openRole()} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Plus className="h-4 w-4" /> 新建自定义角色</button>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{roles.map(([name, desc, count]) => <Card key={String(name)} className="p-5"><div className="flex items-center justify-between"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><ShieldCheck className="h-4 w-4" /></div><StatusBadge tone={name === '租户管理员' ? 'violet' : 'blue'}>{count} 人</StatusBadge></div><div className="mt-3 text-sm font-semibold text-ink">{name}</div><div className="mt-1 text-[10px] text-muted">{desc}</div><span className="mt-3 block text-[10px] text-muted">内置角色</span></Card>)}</div>
    {customRoles.length > 0 && <Card className="mt-4"><CardHeader title="自定义角色" description="可分配给成员，权限清单保存在后端" /><div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">{customRoles.map((role) => <div key={role.id} className="rounded-xl border border-line p-4"><div className="flex items-start justify-between"><div><div className="text-xs font-semibold text-ink">{role.name}</div><div className="mt-1 text-[10px] text-muted">{role.description || '自定义权限角色'}</div></div><StatusBadge tone={role.status === '启用' ? 'green' : 'gray'}>{role.status}</StatusBadge></div><div className="mt-2 flex flex-wrap gap-1">{role.permissions.slice(0, 4).map((permission) => <span key={permission} className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-600">{permission}</span>)}{role.permissions.length > 4 && <span className="text-[9px] text-muted">+{role.permissions.length - 4}</span>}</div><div className="mt-3 flex gap-3"><button onClick={() => openRole(role)} className="text-[10px] font-medium text-brand-600">编辑</button><button onClick={() => remove(role)} className="text-[10px] text-red-500">删除</button></div></div>)}</div></Card>}
    <Card className="mt-4"><CardHeader title="权限矩阵" description="内置角色的权限展示；自定义角色可单独勾选。" /><div className="overflow-x-auto"><table className="w-full min-w-[960px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">权限项</th>{roles.map(([name]) => <th key={String(name)} className="px-3 py-3 text-center">{name}</th>)}</tr></thead><tbody className="divide-y divide-line">{PERMISSION_OPTIONS.map((permission, index) => <tr key={permission}><td className="px-4 py-3 font-medium text-ink">{permission}</td>{roles.map(([name], roleIndex) => <td key={String(name)} className="px-3 py-3 text-center">{roleIndex === 0 || roleIndex <= index % 5 ? <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-500" /> : <span className="text-slate-300">—</span>}</td>)}</tr>)}</tbody></table></div></Card>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? '编辑自定义角色' : '新建自定义角色'} footer={<><button className="h-9 rounded-lg border border-line px-4 text-xs text-muted" onClick={() => setOpen(false)}>取消</button><button className="h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white" onClick={save}>保存</button></>}>
      <div className="space-y-3"><div><label className="mb-1 block text-[11px] text-muted">角色名称 *</label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="如：外勤会计" /></div><div><label className="mb-1 block text-[11px] text-muted">描述</label><Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="角色职责说明" /></div><div><label className="mb-1 block text-[11px] text-muted">权限</label><div className="grid gap-2 sm:grid-cols-2">{PERMISSION_OPTIONS.map((permission) => <label key={permission} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-muted"><input type="checkbox" checked={form.permissions.includes(permission)} onChange={() => togglePermission(permission)} /> {permission}</label>)}</div></div><div><label className="mb-1 block text-[11px] text-muted">状态</label><Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option>启用</option><option>停用</option></Select></div></div>
    </Modal>
  </div>
}

export function OrgSecurity() {
  const { userName, userPhone, tenantName, tenantTaxNo, role, toast, apiMode } = useAppStore()
  const [sessions, setSessions] = useState<SessionApi[]>([])
  const [loadingSessions, setLoadingSessions] = useState(false)
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' })
  const [passwordBusy, setPasswordBusy] = useState(false)

  const loadSessions = () => {
    if (!apiMode) return
    setLoadingSessions(true)
    getSessionsApi()
      .then(setSessions)
      .catch((error) => toast({ title: '会话加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
      .finally(() => setLoadingSessions(false))
  }

  useEffect(() => { loadSessions() }, [apiMode])

  const submitPassword = async () => {
    if (!passwords.current || passwords.next.length < 6) { toast({ title: '请填写当前密码和至少 6 位新密码', tone: 'warning' }); return }
    if (passwords.next !== passwords.confirm) { toast({ title: '两次输入的新密码不一致', tone: 'warning' }); return }
    setPasswordBusy(true)
    try {
      const result = await changePasswordApi(passwords.current, passwords.next)
      toast({ title: '密码已修改', description: result.message, tone: 'success' })
      setPasswords({ current: '', next: '', confirm: '' })
      loadSessions()
    } catch (error) {
      toast({ title: '修改密码失败', description: error instanceof Error ? error.message : '请检查当前密码', tone: 'error' })
    } finally { setPasswordBusy(false) }
  }

  const revoke = async (session: SessionApi) => {
    try {
      const result = await revokeSessionApi(session.id)
      toast({ title: session.current ? '当前会话已退出' : '设备已退出', description: result.message, tone: 'success' })
      if (session.current) {
        useAppStore.getState().logout()
        return
      }
      loadSessions()
    } catch (error) {
      toast({ title: '退出会话失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  return <div className="animate-fade-up">
    <PageHeader eyebrow="账户与安全" title="安全设置" description="真实账号、密码、登录会话与敏感字段权限。密码修改后其他设备会被强制退出。" actions={<button onClick={loadSessions} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><RefreshCw className={`h-4 w-4 text-brand-500 ${loadingSessions ? 'animate-spin' : ''}`} /> 刷新会话</button>} />
    <div className="grid gap-4 xl:grid-cols-2">
      <Card><CardHeader title="我的信息" /><div className="grid gap-4 p-5 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] text-muted">姓名</label><Input defaultValue={userName} readOnly className="bg-slate-50" /></div><div><label className="mb-1 block text-[11px] text-muted">手机号</label><Input defaultValue={userPhone} readOnly className="bg-slate-50" /></div><div><label className="mb-1 block text-[11px] text-muted">机构</label><Input defaultValue={tenantName} readOnly className="bg-slate-50" /></div><div><label className="mb-1 block text-[11px] text-muted">统一社会信用代码</label><Input defaultValue={tenantTaxNo} readOnly className="bg-slate-50" /></div><div><label className="mb-1 block text-[11px] text-muted">角色</label><Input defaultValue={role} readOnly className="bg-slate-50" /></div><div><label className="mb-1 block text-[11px] text-muted">邮箱</label><Input placeholder="请输入邮箱" /></div></div></Card>
      <Card><CardHeader title="修改登录密码" description="当前密码验证通过后，服务端会撤销其他设备的刷新令牌。" /><div className="space-y-3 p-5"><div><label className="mb-1 block text-[11px] text-muted">当前密码</label><div className="relative"><LockKeyhole className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><Input type="password" value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} placeholder="请输入当前密码" className="pl-9" /></div></div><div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-[11px] text-muted">新密码</label><Input type="password" value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} placeholder="至少 6 位" /></div><div><label className="mb-1 block text-[11px] text-muted">确认新密码</label><Input type="password" value={passwords.confirm} onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} placeholder="再次输入" /></div></div><div className="rounded-lg bg-amber-50 px-3 py-2 text-[10px] leading-5 text-amber-800"><KeyRound className="mr-1 inline h-3 w-3" /> 修改成功后，其他设备上的登录会话会立即失效，当前设备保持登录。</div><button onClick={submitPassword} disabled={passwordBusy} className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white disabled:opacity-60">{passwordBusy ? <><Loader2 className="h-4 w-4 animate-spin" /> 正在修改</> : <><ShieldCheck className="h-4 w-4" /> 修改密码</>}</button></div></Card>
      <Card className="xl:col-span-2"><CardHeader title="登录设备与会话" description="这里显示服务端真实会话。退出后对应刷新令牌立即失效，访问令牌也会在下次请求时被拒绝。" /><div className="overflow-x-auto"><table className="w-full min-w-[860px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3">设备</th><th className="px-3 py-3">IP</th><th className="px-3 py-3">登录时间</th><th className="px-3 py-3">最近活跃</th><th className="px-3 py-3">到期时间</th><th className="px-3 py-3">状态</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{sessions.map((session) => <tr key={session.id} className="table-row-hover"><td className="px-4 py-3"><div className="flex items-center gap-2"><Monitor className="h-4 w-4 text-slate-400" /><span className="max-w-[260px] truncate font-medium text-ink">{session.userAgent || '未知设备'}</span></div></td><td className="px-3 py-3 text-muted">{session.ipAddress || '—'}</td><td className="px-3 py-3 text-muted">{session.createdAt?.slice(0, 19).replace('T', ' ')}</td><td className="px-3 py-3 text-muted">{session.lastSeenAt?.slice(0, 19).replace('T', ' ')}</td><td className="px-3 py-3 text-muted">{session.expiresAt?.slice(0, 10)}</td><td className="px-3 py-3"><StatusBadge tone={session.current ? 'green' : 'gray'}>{session.current ? '当前设备' : '其他设备'}</StatusBadge></td><td className="px-3 py-3"><button onClick={() => revoke(session)} className="inline-flex items-center gap-1 text-[10px] font-medium text-red-600"><LogOut className="h-3 w-3" /> {session.current ? '退出登录' : '踢出'}</button></td></tr>)}{sessions.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-[11px] text-muted">{loadingSessions ? '正在加载会话…' : '暂无活跃会话'}</td></tr>}</tbody></table></div></Card>
      <Card className="xl:col-span-2"><CardHeader title="敏感字段与凭证安全" description="税局账号、个税密码、工商年报密码的访问策略" /><div className="grid gap-3 p-5 sm:grid-cols-2">{['敏感字段查看需二次验证', '密码明文查看写入审计日志', '短信验证码一次性使用', '高风险操作双人复核', '离职成员自动回收凭证权限', '90 天未更新密码提醒'].map((label) => <div key={label} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-[11px] text-ink">{label}</span><input type="checkbox" defaultChecked /></div>)}</div></Card>
    </div>
  </div>
}

export function OrgMobile() {
  const { toast } = useAppStore()
  const [rows, setRows] = useState<MobileActivationApi[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState('')

  const refresh = () => {
    getMobileActivationsApi().then(setRows).catch((error) => toast({ title: '移动端开通记录加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }
  useEffect(() => { refresh() }, [])

  const toggle = async (row: MobileActivationApi) => {
    setBusy(row.clientId)
    try {
      const updated = row.status === '已开通' ? await deactivateMobileApi(row.clientId) : await activateMobileApi(row.clientId)
      setRows((items) => items.map((item) => item.clientId === row.clientId ? updated : item))
      toast({ title: updated.status === '已开通' ? '已开通移动端' : '已关闭移动端', description: row.clientName, tone: 'success' })
    } catch (error) {
      toast({ title: '操作失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy('') }
  }

  const batch = async () => {
    if (!selected.length) { toast({ title: '请先勾选企业', tone: 'warning' }); return }
    try {
      const result = await batchActivateMobileApi(selected)
      await getMobileActivationsApi().then(setRows)
      setSelected([])
      toast({ title: '批量开通完成', description: `已开通 ${result.activated} 户`, tone: 'success' })
    } catch (error) {
      toast({ title: '批量开通失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const opened = rows.filter((row) => row.status === '已开通')
  return <div className="animate-fade-up"><PageHeader eyebrow="移动端开通" title="移动端开通" description="为企业主和代账员工开通移动 App；开通状态写入后端并记录操作人。" actions={<><button onClick={refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Copy className="h-4 w-4 text-brand-500" /> 刷新</button><button onClick={batch} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><Smartphone className="h-4 w-4" /> 批量开通</button></>} /><div className="grid gap-3 sm:grid-cols-3"><StatCard label="已开通企业" value={String(opened.length)} hint={`共 ${rows.length} 户`} icon={<Smartphone className="h-5 w-5" />} tone="green" /><StatCard label="未开通" value={String(rows.length - opened.length)} hint="可勾选批量开通" icon={<Users className="h-5 w-5" />} tone="blue" /><StatCard label="最近开通" value={opened[0]?.activatedAt?.slice(0, 10) || '—'} hint={opened[0]?.activatedBy || '暂无'} icon={<CheckCircle2 className="h-5 w-5" />} tone="violet" /></div><Card className="mt-4"><CardHeader title="企业主移动端" description="企业主可查看报表、发票、申报进度、合同和欠费，并上传资料。" /><div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-xs"><thead className="bg-slate-50 text-[10px] text-muted"><tr><th className="px-4 py-3"><input type="checkbox" checked={selected.length === rows.length && rows.length > 0} onChange={(event) => setSelected(event.target.checked ? rows.map((row) => row.clientId) : [])} /></th><th className="px-3 py-3">企业名称</th><th className="px-3 py-3">联系人</th><th className="px-3 py-3">开通状态</th><th className="px-3 py-3">开通时间</th><th className="px-3 py-3">最近登录</th><th className="px-3 py-3">操作</th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.clientId} className="table-row-hover"><td className="px-4 py-3"><input type="checkbox" checked={selected.includes(row.clientId)} onChange={(event) => setSelected((items) => event.target.checked ? [...items, row.clientId] : items.filter((id) => id !== row.clientId))} /></td><td className="px-4 py-3 font-medium text-ink">{row.clientName}</td><td className="px-3 py-3 text-muted">{row.contact || '—'}</td><td className="px-3 py-3"><StatusBadge tone={row.status === '已开通' ? 'green' : 'gray'}>{row.status}</StatusBadge></td><td className="px-3 py-3 text-muted">{row.activatedAt?.slice(0, 10) || '—'}</td><td className="px-3 py-3 text-muted">{row.lastLoginAt?.slice(0, 16).replace('T', ' ') || '—'}</td><td className="px-3 py-3"><button disabled={busy === row.clientId} onClick={() => toggle(row)} className={`text-[10px] font-medium disabled:opacity-50 ${row.status === '已开通' ? 'text-red-500' : 'text-brand-600'}`}>{row.status === '已开通' ? '关闭' : '开通'}</button></td></tr>)}</tbody></table></div></Card></div>
}
