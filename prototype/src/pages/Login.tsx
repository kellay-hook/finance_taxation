import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, CheckCircle2, KeyRound, Loader2, LockKeyhole, RefreshCw, ShieldCheck, Sparkles, UserPlus, Users } from 'lucide-react'
import { useAppStore } from '../store'
import { Button, StatusBadge } from '../components/ui'
import { forgotPasswordApi, getSetupStatusApi, loadWorkspaceApi, localAdminLoginApi, localResetApi, loginApi, resetPasswordApi, setupApi } from '../lib/api'

export function Login() {
  const navigate = useNavigate()
  const { setApiSession, hydrate, toast } = useAppStore()
  const [initialized, setInitialized] = useState<boolean | null>(null)
  const [checking, setChecking] = useState(true)
  const [backendError, setBackendError] = useState('')
  const [busy, setBusy] = useState(false)
  const [localResetEnabled, setLocalResetEnabled] = useState(false)
  const [localResetOpen, setLocalResetOpen] = useState(false)
  const [resetForm, setResetForm] = useState({ phone: '', password: '' })
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [setupForm, setSetupForm] = useState({ tenantName: '', tenantTaxNo: '', adminName: '', adminPhone: '', adminPassword: '' })
  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotPhone, setForgotPhone] = useState('')
  const [forgotToken, setForgotToken] = useState('')
  const [forgotPassword, setForgotPassword] = useState('')
  const [forgotMessage, setForgotMessage] = useState('')
  const [devResetToken, setDevResetToken] = useState('')
  const [forgotBusy, setForgotBusy] = useState(false)

  const check = () => {
    setChecking(true)
    setBackendError('')
    getSetupStatusApi()
      .then((result) => { setInitialized(result.initialized); setLocalResetEnabled(Boolean(result.localResetEnabled)); if (result.localResetEnabled) setLocalResetOpen(true) })
      .catch((error) => setBackendError(error instanceof Error ? error.message : '无法连接后端'))
      .finally(() => setChecking(false))
  }
  useEffect(() => { check() }, [])

  const go = (role: string) => {
    if (role === 'client_owner') navigate('/app/mobile')
    else if (role === 'platform_admin') navigate('/app/platform/tenants')
    else navigate('/app/dashboard')
  }

  const enter = async () => {
    if (!phone.trim() || !password) { toast({ title: '请输入手机号和密码', tone: 'warning' }); return }
    setBusy(true)
    try {
      const session = await loginApi(phone.trim(), password)
      setApiSession(session)
      hydrate(await loadWorkspaceApi())
      toast({ title: '登录成功', description: `欢迎，${session.user.name}`, tone: 'success' })
      go(session.user.role)
    } catch (error) {
      if ((error as { status?: number }).status === 401) setLocalResetOpen(true)
      toast({ title: '登录失败', description: error instanceof Error ? error.message : '请检查账号密码', tone: 'error' })
    } finally { setBusy(false) }
  }

  const enterLocalAdmin = async () => {
    setBusy(true)
    try {
      const session = await localAdminLoginApi()
      setApiSession(session)
      hydrate(await loadWorkspaceApi())
      toast({ title: '已进入本地管理员账号', description: `${session.user.name} · ${session.tenant.name}`, tone: 'success' })
      go(session.user.role)
    } catch (error) {
      toast({ title: '本地管理员登录失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }

  const resetLocal = async () => {
    if (!resetForm.phone || resetForm.password.length < 6) { toast({ title: '请填写手机号和至少 6 位密码', tone: 'warning' }); return }
    setBusy(true)
    try {
      const session = await localResetApi(resetForm.phone, resetForm.password)
      setApiSession(session)
      hydrate(await loadWorkspaceApi())
      toast({ title: '本地管理员已重置', description: `请使用 ${resetForm.phone} 登录`, tone: 'success' })
      go(session.user.role)
    } catch (error) {
      toast({ title: '重置失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }

  const requestReset = async () => {
    if (!forgotPhone.trim()) { toast({ title: '请输入注册手机号', tone: 'warning' }); return }
    setForgotBusy(true)
    try {
      const result = await forgotPasswordApi(forgotPhone.trim())
      setForgotMessage(result.message)
      setDevResetToken(result.devResetToken || '')
      toast({ title: '重置令牌已生成', description: result.devResetToken ? '开发环境令牌已显示在页面上' : '请通过短信或管理员获取', tone: 'success' })
    } catch (error) {
      toast({ title: '请求重置失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setForgotBusy(false) }
  }

  const submitReset = async () => {
    if (!forgotToken.trim() || forgotPassword.length < 6) { toast({ title: '请填写重置令牌和至少 6 位新密码', tone: 'warning' }); return }
    setForgotBusy(true)
    try {
      await resetPasswordApi(forgotToken.trim(), forgotPassword)
      toast({ title: '密码已重置', description: '请使用新密码登录', tone: 'success' })
      setPhone(forgotPhone.trim())
      setPassword('')
      setForgotOpen(false)
      setForgotToken('')
      setForgotPassword('')
      setDevResetToken('')
    } catch (error) {
      toast({ title: '重置失败', description: error instanceof Error ? error.message : '令牌可能已过期', tone: 'error' })
    } finally { setForgotBusy(false) }
  }

  const setup = async () => {
    if (!setupForm.tenantName || !setupForm.tenantTaxNo || !setupForm.adminName || !setupForm.adminPhone || setupForm.adminPassword.length < 6) {
      toast({ title: '请填写完整信息', description: '密码至少 6 位。', tone: 'warning' })
      return
    }
    setBusy(true)
    try {
      const session = await setupApi(setupForm)
      setApiSession(session)
      hydrate(await loadWorkspaceApi())
      toast({ title: '初始化完成', description: `已创建 ${session.tenant.name}`, tone: 'success' })
      go(session.user.role)
    } catch (error) {
      const message = error instanceof Error ? error.message : '初始化失败'
      if (message.includes('已初始化')) setInitialized(true)
      toast({ title: '初始化失败', description: message, tone: 'error' })
    } finally { setBusy(false) }
  }

  return (
    <div className="min-h-screen bg-[#0f172a] text-white">
      <div className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
        <div className="relative hidden overflow-hidden p-10 lg:flex lg:flex-col lg:justify-between xl:p-16">
          <div className="absolute inset-0 bg-grid opacity-60" />
          <div className="absolute -left-24 top-24 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500 text-lg font-bold shadow-lg shadow-brand-500/30">财</div>
              <div><div className="text-xl font-semibold tracking-tight">财税云台</div><div className="text-[10px] font-medium tracking-[0.22em] text-white/50">FINTAX CLOUD</div></div>
            </div>
            <div className="mt-20 max-w-xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-white/70"><Sparkles className="h-3.5 w-3.5 text-brand-400" /> 代理记账 SaaS · 完整会计核算 · AI Agent</div>
              <h1 className="text-4xl font-semibold leading-[1.15] tracking-tight xl:text-5xl">把代账公司的<br /><span className="text-brand-400">客户、票据、账务、申报</span><br />装进一个工作台。</h1>
              <p className="mt-5 max-w-lg text-sm leading-7 text-white/60">从客户建档到合同收费，从凭证结账到多省申报，从风险预警到 AI 草稿审批。所有敏感操作留痕，所有 AI 写操作人工确认。</p>
            </div>
          </div>
          <div className="relative grid max-w-2xl grid-cols-3 gap-3">
            {[
              { value: '多租户', label: '数据隔离', icon: Users },
              { value: '全流程', label: '账务与申报', icon: CheckCircle2 },
              { value: '99.9%', label: '目标可用性', icon: ShieldCheck },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
                <item.icon className="mb-3 h-4 w-4 text-brand-400" />
                <div className="text-xl font-semibold">{item.value}</div>
                <div className="mt-0.5 text-[10px] text-white/50">{item.label}</div>
              </div>
            ))}
          </div>
          <div className="relative flex items-center gap-3 text-[10px] text-white/40"><span>© 2026 财税云台</span><span>·</span><span>多租户隔离</span><span>·</span><span>PIPL / 等保二级起步</span><span>·</span><span>敏感字段加密</span></div>
        </div>

        <div className="flex items-center justify-center bg-canvas p-5 text-ink lg:p-10">
          <div className="w-full max-w-[500px]">
            <div className="mb-6 flex items-center gap-2 lg:hidden"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 font-bold text-white">财</div><span className="text-lg font-semibold">财税云台</span></div>
            <div className="rounded-2xl border border-line bg-white p-6 shadow-card lg:p-8">
              {checking ? (
                <div className="flex flex-col items-center py-16 text-center"><Loader2 className="h-8 w-8 animate-spin text-brand-500" /><div className="mt-3 text-sm font-medium text-ink">正在检查系统状态…</div></div>
              ) : backendError ? (
                <div className="py-8 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-500"><RefreshCw className="h-6 w-6" /></div><h2 className="mt-3 text-lg font-semibold">无法连接后端服务</h2><p className="mt-2 text-xs leading-6 text-muted">{backendError}</p><p className="mt-2 text-[10px] leading-5 text-muted">请先启动后端（仓库根目录运行 `.\dev.cmd`），再刷新此页面。</p><Button className="mt-4" onClick={check}>重新检查</Button></div>
              ) : initialized === false ? (
                <div>
                  <div className="flex items-start justify-between"><div><h2 className="text-xl font-semibold tracking-tight">首次初始化</h2><p className="mt-1 text-xs text-muted">系统还没有账号。创建机构和第一个管理员后即可登录。</p></div><StatusBadge tone="amber">待初始化</StatusBadge></div>
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2"><label className="mb-1.5 block text-[11px] font-medium text-muted">机构名称 *</label><input value={setupForm.tenantName} onChange={(event) => setSetupForm({ ...setupForm, tenantName: event.target.value })} placeholder="如：某某财税服务有限公司" className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand-400" /></div>
                    <div className="sm:col-span-2"><label className="mb-1.5 block text-[11px] font-medium text-muted">统一社会信用代码 *</label><input value={setupForm.tenantTaxNo} onChange={(event) => setSetupForm({ ...setupForm, tenantTaxNo: event.target.value })} placeholder="请输入机构税号" className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand-400" /></div>
                    <div><label className="mb-1.5 block text-[11px] font-medium text-muted">管理员姓名 *</label><input value={setupForm.adminName} onChange={(event) => setSetupForm({ ...setupForm, adminName: event.target.value })} placeholder="管理员姓名" className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand-400" /></div>
                    <div><label className="mb-1.5 block text-[11px] font-medium text-muted">管理员手机号 *</label><input value={setupForm.adminPhone} onChange={(event) => setSetupForm({ ...setupForm, adminPhone: event.target.value })} placeholder="登录手机号" className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand-400" /></div>
                    <div className="sm:col-span-2"><label className="mb-1.5 block text-[11px] font-medium text-muted">管理员密码 *</label><div className="relative"><LockKeyhole className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input type="password" value={setupForm.adminPassword} onChange={(event) => setSetupForm({ ...setupForm, adminPassword: event.target.value })} placeholder="至少 6 位" className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-400" /></div></div>
                  </div>
                  <Button size="lg" className="mt-5 w-full" onClick={setup} disabled={busy}>{busy ? <><Loader2 className="h-4 w-4 animate-spin" /> 正在初始化…</> : <><UserPlus className="h-4 w-4" /> 创建管理员并进入系统</>}</Button>
                  <div className="mt-3 text-center text-[10px] text-muted"><button onClick={check} className="text-brand-600">重新检查</button></div>
                </div>
              ) : (
                <div>
                  <div className="flex items-start justify-between"><div><h2 className="text-xl font-semibold tracking-tight">登录财税云台</h2><p className="mt-1 text-xs text-muted">使用管理员分配的账号登录。</p></div><StatusBadge tone="green">服务端认证</StatusBadge></div>
                  <div className="mt-6 space-y-4">
                    <div><label className="mb-1.5 block text-[11px] font-medium text-muted">手机号</label><div className="relative"><Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="请输入手机号" className="h-11 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-400" /></div></div>
                    <div><label className="mb-1.5 block text-[11px] font-medium text-muted">密码</label><div className="relative"><LockKeyhole className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') enter() }} placeholder="请输入密码" className="h-11 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-400" /></div></div>
                    <div className="flex items-center justify-between text-[10px] text-muted"><span>密码至少 6 位，连续失败会触发临时锁定</span><button onClick={() => { setForgotOpen((value) => !value); setForgotPhone(phone) }} className="font-medium text-brand-600 hover:text-brand-700">忘记密码？</button></div>
                    {forgotOpen && <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3">
                      <div className="flex items-center justify-between"><div className="flex items-center gap-2 text-[11px] font-semibold text-brand-800"><KeyRound className="h-3.5 w-3.5" /> 通过重置令牌找回密码</div><button onClick={() => setForgotOpen(false)} className="text-[10px] text-brand-700">收起</button></div>
                      <p className="mt-1 text-[10px] leading-5 text-brand-700">输入注册手机号生成一次性令牌。生产环境应由短信服务发送；本地开发会直接显示令牌。</p>
                      <div className="mt-2 flex gap-2"><input value={forgotPhone} onChange={(event) => setForgotPhone(event.target.value)} placeholder="注册手机号" className="h-9 min-w-0 flex-1 rounded-lg border border-brand-200 bg-white px-3 text-xs outline-none focus:border-brand-400" /><Button size="sm" onClick={requestReset} disabled={forgotBusy}>{forgotBusy ? '生成中…' : '获取令牌'}</Button></div>
                      {forgotMessage && <div className="mt-2 rounded-lg bg-white/80 px-2.5 py-2 text-[10px] leading-5 text-brand-800">{forgotMessage}{devResetToken && <div className="mt-1 break-all font-mono text-[9px] text-brand-700">开发令牌：{devResetToken}</div>}</div>}
                      <div className="mt-2 grid gap-2 sm:grid-cols-2"><input value={forgotToken} onChange={(event) => setForgotToken(event.target.value)} placeholder="重置令牌" className="h-9 rounded-lg border border-brand-200 bg-white px-3 text-xs outline-none focus:border-brand-400" /><input type="password" value={forgotPassword} onChange={(event) => setForgotPassword(event.target.value)} placeholder="新密码（至少 6 位）" className="h-9 rounded-lg border border-brand-200 bg-white px-3 text-xs outline-none focus:border-brand-400" /></div>
                      <Button size="sm" className="mt-2 w-full" onClick={submitReset} disabled={forgotBusy}>{forgotBusy ? '重置中…' : '重置密码'}</Button>
                    </div>}
                    <Button size="lg" className="w-full" onClick={enter} disabled={busy}>{busy ? <><Loader2 className="h-4 w-4 animate-spin" /> 正在登录…</> : <>登录 <ArrowRight className="h-4 w-4" /></>}</Button>
                    <div className="rounded-xl border border-line bg-slate-50 px-3 py-2.5 text-[10px] leading-5 text-muted"><ShieldCheck className="mr-1 inline h-3 w-3 text-emerald-500" /> 账号、租户和权限均来自后端数据库。</div>
                    {localResetEnabled && !localResetOpen && <button onClick={() => setLocalResetOpen(true)} className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100">无法登录？重置本地管理员</button>}
                    {localResetEnabled && localResetOpen && <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3"><div className="flex items-center justify-between"><div className="flex items-center gap-2 text-[11px] font-semibold text-amber-800"><KeyRound className="h-3.5 w-3.5" /> 重置本地管理员并登录</div><button onClick={() => setLocalResetOpen(false)} className="text-[10px] text-amber-700">收起</button></div><p className="mt-1 text-[10px] leading-5 text-amber-700">忘记密码或没有账号时使用。可一键进入本机管理员账号，或设置新的手机号和密码后登录；不会删除客户、合同、凭证等业务数据。</p><Button size="sm" className="mt-2 w-full" onClick={enterLocalAdmin} disabled={busy}>{busy ? '处理中…' : '一键进入本地管理员'}</Button><div className="my-2 flex items-center gap-2 text-[9px] text-amber-700"><span className="h-px flex-1 bg-amber-200" />或设置新登录信息<span className="h-px flex-1 bg-amber-200" /></div><div className="mt-2 grid gap-2 sm:grid-cols-2"><input value={resetForm.phone} onChange={(event) => setResetForm({ ...resetForm, phone: event.target.value })} placeholder="管理员手机号" className="h-9 rounded-lg border border-amber-200 bg-white px-3 text-xs outline-none focus:border-amber-400" /><input type="password" value={resetForm.password} onChange={(event) => setResetForm({ ...resetForm, password: event.target.value })} placeholder="新密码（至少6位）" className="h-9 rounded-lg border border-amber-200 bg-white px-3 text-xs outline-none focus:border-amber-400" /></div><Button size="sm" className="mt-2 w-full" onClick={resetLocal} disabled={busy}>{busy ? '重置中…' : '重置并登录'}</Button></div>}
                  </div>
                </div>
              )}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">{['客户 360', '凭证与报表', 'AI 审批链'].map((label) => <div key={label} className="rounded-lg border border-line bg-white px-3 py-2 text-center text-[10px] text-muted">{label}</div>)}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

