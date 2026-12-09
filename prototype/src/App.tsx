import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import { getMeApi, loadWorkspaceApi } from './lib/api'
import { AppShell } from './components/AppShell'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Clients, ClientDetail } from './pages/Clients'
import { ContractDetail, Contracts, ContractDispatch, ContractRenewals, ContractsReview, ContractSettings, Fees, FeesProgress, FeesReview, FeesSettings } from './pages/Contracts'
import { InvoiceDetail, InvoiceInput, InvoiceIssue, InvoiceManage, InvoiceSettings } from './pages/Invoices'
import { Bookkeeping, BookkeepingSettings, FixedAssets, Migration, Payroll, Reports, Vouchers } from './pages/Bookkeeping'
import { BankStatementsPage, InventoryPage } from './pages/InventoryBank'
import { TaxOverview } from './pages/TaxOverview'
import { TaxAnnual, TaxArchive, TaxBatch, TaxBusinessReport, TaxIIT, TaxMissed, TaxProgress, TaxQuickLinks, TaxSingle, TaxSocial } from './pages/TaxPages'
import { ArchivePage, Risk } from './pages/ArchiveRisk'
import { PlatformBilling, PlatformPayments, PlatformPlans, PlatformTenants, PlatformUsage } from './pages/Platform'
import { OrgMembers, OrgMobile, OrgRoles, OrgSecurity } from './pages/Org'
import { ContentCenter, ContentLive, ContentVideos, Support } from './pages/Content'
import { Analytics, ArchiveExpiring, ArchiveSettings, ChurnReview, ClientRecycle, ClientSettings, CrmFollowUps, CrmLeads, DashboardTasks, DocIntake, FieldWork, NotFound, RiskEvents, RiskRules, SettingsPage } from './pages/Misc'
import { AiPage, MobilePreview } from './pages/MobileAI'
import { useAppStore } from './store'

function RequireAuth({ children }: { children: ReactNode }) {
  const { loggedIn } = useAppStore()
  const location = useLocation()
  const [hydrated, setHydrated] = useState(() => useAppStore.persist.hasHydrated())

  useEffect(() => {
    if (useAppStore.persist.hasHydrated()) {
      setHydrated(true)
      return
    }
    return useAppStore.persist.onFinishHydration(() => setHydrated(true))
  }, [])

  if (!hydrated) {
    return <div className="flex min-h-screen items-center justify-center bg-canvas text-xs text-muted">正在恢复登录状态…</div>
  }
  if (!loggedIn) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

function MobileRedirect() {
  return <Navigate to="/app/mobile" replace />
}

export default function App() {
  const { loggedIn, apiMode, logout, setApiSession, hydrate } = useAppStore()

  useEffect(() => {
    const onUnauthorized = () => logout()
    window.addEventListener('fintax:unauthorized', onUnauthorized)
    return () => window.removeEventListener('fintax:unauthorized', onUnauthorized)
  }, [logout])

  useEffect(() => {
    if (!loggedIn || !apiMode) return
    let cancelled = false
    getMeApi()
      .then(async (session) => {
        if (cancelled) return
        setApiSession(session)
        const data = await loadWorkspaceApi()
        if (!cancelled) hydrate(data)
      })
      .catch((error) => {
        if (!cancelled && (error as { status?: number }).status === 401) logout()
      })
    return () => { cancelled = true }
  }, [apiMode, loggedIn, hydrate, logout, setApiSession])

  return <Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
      <Route index element={<Navigate to="/app/dashboard" replace />} />
      <Route path="dashboard" element={<Dashboard />} />
      <Route path="dashboard/tasks" element={<DashboardTasks />} />
      <Route path="dashboard/analytics" element={<Analytics />} />
      <Route path="clients" element={<Clients />} />
      <Route path="clients/recycle" element={<ClientRecycle />} />
      <Route path="clients/churn-review" element={<ChurnReview />} />
      <Route path="clients/settings" element={<ClientSettings />} />
      <Route path="clients/:id" element={<ClientDetail />} />
      <Route path="crm/leads" element={<CrmLeads />} />
      <Route path="crm/follow-ups" element={<CrmFollowUps />} />
      <Route path="crm/field-work" element={<FieldWork />} />
      <Route path="crm/doc-intake" element={<DocIntake />} />
      <Route path="contracts" element={<Contracts />} />
      <Route path="contracts/:id" element={<ContractDetail />} />
      <Route path="contracts/review" element={<ContractsReview />} />
      <Route path="contracts/dispatch" element={<ContractDispatch />} />
      <Route path="contracts/renewals" element={<ContractRenewals />} />
      <Route path="contracts/settings" element={<ContractSettings />} />
      <Route path="fees" element={<Fees />} />
      <Route path="fees/review" element={<FeesReview />} />
      <Route path="fees/progress" element={<FeesProgress />} />
      <Route path="fees/settings" element={<FeesSettings />} />
      <Route path="invoices/issue" element={<InvoiceIssue />} />
      <Route path="invoices/:id" element={<InvoiceDetail />} />
      <Route path="invoices/input" element={<InvoiceInput />} />
      <Route path="invoices/manage" element={<InvoiceManage />} />
      <Route path="invoices/settings" element={<InvoiceSettings />} />
      <Route path="bookkeeping" element={<Bookkeeping />} />
      <Route path="bookkeeping/vouchers" element={<Vouchers />} />
      <Route path="bookkeeping/reports" element={<Reports />} />
      <Route path="bookkeeping/assets" element={<FixedAssets />} />
      <Route path="bookkeeping/payroll" element={<Payroll />} />
      <Route path="bookkeeping/inventory" element={<InventoryPage />} />
      <Route path="bookkeeping/bank" element={<BankStatementsPage />} />
      <Route path="bookkeeping/migration" element={<Migration />} />
      <Route path="bookkeeping/settings" element={<BookkeepingSettings />} />
      <Route path="tax/overview" element={<TaxOverview />} />
      <Route path="tax/annual" element={<TaxAnnual />} />
      <Route path="tax/iit" element={<TaxIIT />} />
      <Route path="tax/batch" element={<TaxBatch />} />
      <Route path="tax/social" element={<TaxSocial />} />
      <Route path="tax/single" element={<TaxSingle />} />
      <Route path="tax/progress" element={<TaxProgress />} />
      <Route path="tax/business-report" element={<TaxBusinessReport />} />
      <Route path="tax/archive" element={<TaxArchive />} />
      <Route path="tax/missed" element={<TaxMissed />} />
      <Route path="tax/quick-links" element={<TaxQuickLinks />} />
      <Route path="archive" element={<ArchivePage />} />
      <Route path="archive/expiring" element={<ArchiveExpiring />} />
      <Route path="archive/settings" element={<ArchiveSettings />} />
      <Route path="risk" element={<Risk />} />
      <Route path="risk/events" element={<RiskEvents />} />
      <Route path="risk/rules" element={<RiskRules />} />
      <Route path="platform/plans" element={<PlatformPlans />} />
      <Route path="platform/tenants" element={<PlatformTenants />} />
      <Route path="platform/billing" element={<PlatformBilling />} />
      <Route path="platform/payments" element={<PlatformPayments />} />
      <Route path="platform/usage" element={<PlatformUsage />} />
      <Route path="org/members" element={<OrgMembers />} />
      <Route path="org/roles" element={<OrgRoles />} />
      <Route path="org/security" element={<OrgSecurity />} />
      <Route path="org/mobile" element={<OrgMobile />} />
      <Route path="content" element={<ContentCenter />} />
      <Route path="content/videos" element={<ContentVideos />} />
      <Route path="content/live" element={<ContentLive />} />
      <Route path="support" element={<Support />} />
      <Route path="settings" element={<SettingsPage section="base" />} />
      <Route path="settings/tax" element={<SettingsPage section="tax" />} />
      <Route path="settings/notifications" element={<SettingsPage section="notifications" />} />
      <Route path="settings/integrations" element={<SettingsPage section="integrations" />} />
      <Route path="settings/audit" element={<SettingsPage section="audit" />} />
      <Route path="mobile" element={<MobilePreview />} />
      <Route path="ai" element={<AiPage />} />
      <Route path="*" element={<NotFound />} />
    </Route>
    <Route path="/m/*" element={<MobileRedirect />} />
    <Route path="/" element={<Navigate to="/app/dashboard" replace />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
}
