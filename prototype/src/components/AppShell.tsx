import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, ChevronDown, Command, CreditCard, HelpCircle, LogOut, Menu, MessageSquareText,
  Settings2, ShieldCheck, Smartphone, Sparkles, UserRound, X,
} from 'lucide-react'
import { activeModule, moduleLabel, moduleNav, moreNav, topNav } from '../navigation'
import { useAppStore } from '../store'
import { Avatar, Button, StatusBadge } from './ui'
import { AIAssistant } from './AIAssistant'
import { ToastStack } from './ToastStack'
import { cn } from '../lib/cn'
import { ApiError, clearApiToken, loadWorkspaceApi } from '../lib/api'

const roleLabels: Record<string, string> = {
  tenant_admin: '租户管理员', manager: '主管', accountant: '记账会计', tax_filer: '报税会计', client_owner: '企业主', platform_admin: '平台运营',
}

export function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const [moreOpen, setMoreOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const { userName, tenantName, role, apiMode, apiToken, clients, logout, setAiOpen, aiOpen, hydrate, toast } = useAppStore()
  const module = activeModule(location.pathname)
  const sections = moduleNav[module] || moduleNav.dashboard
  const adminPlatformPaths = ['/app/platform/tenants', '/app/platform/usage', '/app/platform/payments']
  const visibleMoreNav = moreNav
  const platformForbidden = adminPlatformPaths.some((path) => location.pathname.startsWith(path)) && role !== 'platform_admin'
  const visibleSections = module === 'platform' && role !== 'platform_admin'
    ? sections.map((section) => ({ ...section, items: section.items.filter((item) => !adminPlatformPaths.some((path) => item.path.startsWith(path))) })).filter((section) => section.items.length > 0)
    : sections

  useEffect(() => {
    if (!apiMode || !apiToken) return
    let cancelled = false
    loadWorkspaceApi()
      .then((data) => { if (!cancelled) hydrate(data) })
      .catch((error) => {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 401) {
          clearApiToken()
          logout()
          navigate('/login')
          return
        }
        toast({ title: '数据刷新失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'warning' })
      })
    return () => { cancelled = true }
  }, [apiMode, apiToken, hydrate, logout, navigate])

  const pageTitle = useMemo(() => {
    const all = visibleSections.flatMap((section) => section.items)
    const exact = all.find((item) => item.path === location.pathname)
    if (exact) return exact.label
    const prefix = all.filter((item) => location.pathname.startsWith(`${item.path}/`)).sort((a, b) => b.path.length - a.path.length)[0]
    return prefix?.label || moduleLabel[module]
  }, [location.pathname, module, visibleSections])

  return (
    <div className="min-h-screen bg-canvas">
      <header className="fixed inset-x-0 top-0 z-40 h-14 border-b border-line bg-white/95 backdrop-blur">
        <div className="flex h-full items-center gap-4 px-4 lg:px-5">
          <Link to="/app/dashboard" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-sm font-bold text-white shadow-sm">财</div>
            <div className="hidden sm:block">
              <div className="text-[14px] font-semibold tracking-tight text-ink">财税云台</div>
              <div className="text-[9px] font-medium tracking-[0.14em] text-muted">Fintax Cloud</div>
            </div>
          </Link>
          <button className="rounded-lg p-2 text-muted hover:bg-slate-100 lg:hidden" onClick={() => setMobileNavOpen((value) => !value)}>
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <nav className="hidden items-center gap-0.5 lg:flex">
            {topNav.map((item) => (
              <NavLink key={item.module} to={item.path} className={cn('rounded-lg px-3 py-2 text-[13px] font-medium transition', module === item.module ? 'bg-brand-50 text-brand-700' : 'text-muted hover:bg-slate-100 hover:text-ink')}>
                {item.label}
              </NavLink>
            ))}
            <div className="relative">
              <button onClick={() => { setMoreOpen((value) => !value); setToolsOpen(false); setProfileOpen(false) }} className={cn('flex items-center gap-1 rounded-lg px-3 py-2 text-[13px] font-medium text-muted transition hover:bg-slate-100 hover:text-ink', ['platform', 'org', 'content', 'settings'].includes(module) && 'bg-brand-50 text-brand-700')}>
                更多 <ChevronDown className="h-3 w-3" />
              </button>
              {moreOpen && (
                <div className="absolute left-0 top-11 w-52 rounded-xl border border-line bg-white p-1.5 shadow-float">
                  {visibleMoreNav.map((item) => (
                    <button key={item.path} onClick={() => { navigate(item.path); setMoreOpen(false) }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-muted hover:bg-slate-50 hover:text-ink">
                      <item.icon className="h-4 w-4" /> {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <div className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-medium text-emerald-700 xl:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> 服务已连接
            </div>
            <button className="hidden h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[11px] text-muted hover:border-brand-300 hover:text-brand-600 xl:flex" onClick={() => setAiOpen(true)}>
              <Sparkles className="h-3.5 w-3.5 text-brand-500" /> AI 助手 <span className="rounded bg-slate-100 px-1 py-0.5 text-[9px]">⌘K</span>
            </button>
            <div className="relative">
              <button className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted hover:bg-slate-100" onClick={() => { setToolsOpen((value) => !value); setMoreOpen(false); setProfileOpen(false) }}>
                <Settings2 className="h-4 w-4" /> <span className="hidden xl:inline">系统工具</span> <ChevronDown className="h-3 w-3" />
              </button>
              {toolsOpen && (
                <div className="absolute right-0 top-10 w-44 rounded-xl border border-line bg-white p-1.5 shadow-float">
                  {['相关下载', '客户端下载', '智能检测', '清理缓存'].map((label) => (
                    <button key={label} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-muted hover:bg-slate-50 hover:text-ink" onClick={() => { setToolsOpen(false); navigate('/app/support') }}>
                      <Settings2 className="h-3.5 w-3.5" /> {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button className="relative rounded-lg p-2 text-muted hover:bg-slate-100" onClick={() => navigate('/app/dashboard/tasks')}>
              <Bell className="h-4 w-4" /><span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-brand-500 ring-2 ring-white" />
            </button>
            <div className="relative">
              <button className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-slate-100" onClick={() => { setProfileOpen((value) => !value); setMoreOpen(false); setToolsOpen(false) }}>
                <Avatar name={userName} size="sm" />
                <div className="hidden text-left xl:block">
                  <div className="max-w-[110px] truncate text-[11px] font-medium text-ink">{tenantName}</div>
                  <div className="text-[9px] text-muted">{roleLabels[role]}</div>
                </div>
                <ChevronDown className="hidden h-3 w-3 text-muted xl:block" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-11 w-60 rounded-xl border border-line bg-white p-2 shadow-float">
                  <div className="rounded-lg bg-slate-50 px-3 py-2.5">
                    <div className="text-xs font-semibold text-ink">{userName}</div>
                    <div className="mt-0.5 text-[10px] text-muted">{tenantName}</div>
                    <div className="mt-2 flex items-center gap-2"><StatusBadge tone="green">专业版</StatusBadge><span className="text-[10px] text-muted">有效期至 2027-03-31</span></div>
                  </div>
                  <div className="my-1.5 border-t border-line" />
                  <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-muted hover:bg-slate-50 hover:text-ink" onClick={() => navigate('/app/org/members')}><UserRound className="h-3.5 w-3.5" /> 账户与安全</button>
                  <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-muted hover:bg-slate-50 hover:text-ink" onClick={() => navigate('/app/mobile')}><Smartphone className="h-3.5 w-3.5" /> 移动端预览</button>
                  <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-red-500 hover:bg-red-50" onClick={() => { logout(); navigate('/login') }}><LogOut className="h-3.5 w-3.5" /> 退出登录</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <aside className={cn('fixed bottom-0 left-0 top-14 z-30 w-[232px] border-r border-line bg-white transition-transform lg:translate-x-0', mobileNavOpen ? 'translate-x-0 shadow-float' : '-translate-x-full')}>
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-2 border-b border-line px-4 py-3.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-ink">云</div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-semibold text-ink">{tenantName}</div>
              <div className="text-[9px] text-muted">{clients.length} 户客户 · 8 名成员</div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-muted" />
          </div>
          <nav className="flex-1 overflow-y-auto px-2.5 py-3">
            {visibleSections.map((section) => (
              <div key={section.title || 'main'} className="mb-4">
                {section.title && <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-400">{section.title}</div>}
                <div className="space-y-0.5">
                  {section.items.map((item) => (
                    <NavLink key={`${section.title}-${item.path}-${item.label}`} to={item.path} onClick={() => setMobileNavOpen(false)} className={({ isActive }) => cn('group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] font-medium transition', isActive ? 'bg-brand-50 text-brand-700' : 'text-muted hover:bg-slate-50 hover:text-ink')}>
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.badge && <span className={cn('rounded-full px-1.5 py-0.5 text-[9px]', item.badge === '新' ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-500')}>{item.badge}</span>}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <div className="border-t border-line p-3">
            <div className="rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 p-3 text-white">
              <div className="flex items-center justify-between"><span className="text-[10px] font-medium text-white/70">本月用量</span><span className="text-[10px] text-white/60">专业版</span></div>
              <div className="mt-2 flex items-end justify-between"><span className="text-lg font-semibold">186<span className="ml-1 text-[10px] font-normal text-white/60">/ 200 户</span></span><span className="text-[10px] text-orange-300">93%</span></div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full w-[93%] rounded-full bg-orange-400" /></div>
              <button className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg bg-white/10 py-1.5 text-[10px] text-white/90 hover:bg-white/15" onClick={() => navigate('/app/platform/plans')}><CreditCard className="h-3 w-3" /> 升级套餐</button>
            </div>
          </div>
        </div>
      </aside>

      {mobileNavOpen && <div className="fixed inset-0 z-20 bg-slate-950/20 lg:hidden" onClick={() => setMobileNavOpen(false)} />}

      <main className="min-h-screen pt-14 lg:pl-[232px]">
        <div className="border-b border-line bg-white/60 px-4 py-2.5 lg:px-6">
          <div className="flex items-center justify-between gap-3 text-[10px] text-muted">
            <div className="flex items-center gap-1.5"><span>{moduleLabel[module]}</span><span className="text-slate-300">/</span><span className="font-medium text-ink">{pageTitle}</span></div>
            <div className="hidden items-center gap-3 md:flex"><span>征期：2026-12-15 截止</span><span className="text-slate-300">·</span><span>数据更新时间 09:42</span></div>
          </div>
        </div>
        <div className="mx-auto max-w-[1620px] px-4 py-5 lg:px-6">
          {platformForbidden ? <div className="flex min-h-[60vh] flex-col items-center justify-center text-center"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"><ShieldCheck className="h-6 w-6" /></div><div className="mt-4 text-lg font-semibold text-ink">无权限访问平台运营</div><div className="mt-1 text-xs text-muted">当前角色为 {roleLabels[role] || role}，平台套餐、租户和账单仅平台运营可访问。</div><button onClick={() => navigate('/app/dashboard')} className="mt-4 h-9 rounded-lg bg-brand-500 px-4 text-xs font-medium text-white">返回工作台</button></div> : <Outlet />}
        </div>
      </main>

      <button onClick={() => setAiOpen(!aiOpen)} className="fixed bottom-6 right-6 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-brand-500 text-white shadow-float transition hover:bg-brand-600" title="打开 AI 助手">
        <Sparkles className="h-5 w-5" />
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[8px] font-semibold text-white">AI</span>
      </button>
      <AIAssistant />
      <ToastStack />
      <button onClick={() => navigate('/app/support')} className="fixed bottom-24 right-6 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-muted shadow-card hover:text-brand-600" title="帮助中心">
        <HelpCircle className="h-4 w-4" />
      </button>
      <div className="fixed bottom-24 right-16 z-20 hidden items-center gap-1 rounded-full border border-line bg-white px-2 py-1 text-[9px] text-muted shadow-card xl:flex">
        <MessageSquareText className="h-3 w-3 text-brand-500" /> 在线客服
      </div>
      <div className="fixed bottom-12 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-white/90 px-3 py-1 text-[9px] text-muted shadow-card backdrop-blur 2xl:flex">
        <ShieldCheck className="h-3 w-3 text-emerald-500" /> 数据来自 API · 敏感字段已脱敏 · AI 写操作需审批
      </div>
      <div className="hidden"><Command /></div>
    </div>
  )
}
