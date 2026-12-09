import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUp, Bell, Bot, Building2, CheckCircle2, ChevronRight, CircleAlert, ClipboardCheck, Cpu, FileText, Home, KeyRound, Landmark, MessageSquareText, ReceiptText, RefreshCw, Save, Send, Settings2, ShieldCheck, Smartphone, Sparkles, UserRound, WalletCards, Wifi, WifiOff } from 'lucide-react'
import { Button, Card, CardHeader, Input, Modal, PageHeader, ProgressBar, Select, StatusBadge } from '../components/ui'
import { useAppStore } from '../store'
import { createAiConversationApi, decideAiActionApi, getAiConfigApi, getAiConversationMessagesApi, getAiConversationsApi, getAiStatusApi, listAiActionsApi, saveAiConfigApi, sendAiConversationMessageApi, testAiConfigApi, type AiActionApi, type AiConfigApi, type AiConfigTestApi, type AiConversationApi, type AiStatusApi } from '../lib/api'
import { cn } from '../lib/cn'
import { AiMarkdown } from '../components/AiMarkdown'

export function MobilePreview() {
  const [app, setApp] = useState<'client' | 'staff'>('client')
  const [tab, setTab] = useState('home')
  const navigate = useNavigate()
  const { setAiOpen, toast } = useAppStore()
  const clientTabs = [{ key: 'home', label: '首页', icon: Home }, { key: 'reports', label: '报表', icon: Landmark }, { key: 'invoices', label: '发票', icon: ReceiptText }, { key: 'messages', label: '消息', icon: MessageSquareText }, { key: 'me', label: '我的', icon: UserRound }]
  const staffTabs = [{ key: 'home', label: '任务', icon: ClipboardCheck }, { key: 'clients', label: '客户', icon: Building2 }, { key: 'approvals', label: '审批', icon: ShieldCheck }, { key: 'messages', label: '消息', icon: MessageSquareText }, { key: 'me', label: '我的', icon: UserRound }]
  const tabs = app === 'client' ? clientTabs : staffTabs
  return <div className="animate-fade-up">
    <PageHeader eyebrow="移动端" title="企业主 + 代账员工 App" description="企业主查看报表、发票、申报进度和资料；员工处理待办、审批、拍照上传和客户 360。" actions={<><button onClick={async () => { await navigator.clipboard?.writeText(window.location.origin + '/app/mobile'); toast({ title: '下载地址已复制', description: '可在企业微信或短信中发送给客户', tone: 'success' }) }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink"><Smartphone className="h-4 w-4 text-brand-500" /> 复制下载地址</button><button onClick={() => navigate('/app/org/mobile')} className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white"><CheckCircle2 className="h-4 w-4" /> 批量开通</button></>} />
    <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-slate-100 p-1"><button onClick={() => { setApp('client'); setTab('home') }} className={cn('rounded-lg px-4 py-2 text-xs font-medium', app === 'client' ? 'bg-white text-ink shadow-sm' : 'text-muted')}>企业主端</button><button onClick={() => { setApp('staff'); setTab('home') }} className={cn('rounded-lg px-4 py-2 text-xs font-medium', app === 'staff' ? 'bg-white text-ink shadow-sm' : 'text-muted')}>员工端</button></div>
        <Card className="p-5"><div className="text-sm font-semibold text-ink">{app === 'client' ? '企业主移动端' : '代账员工移动端'}</div><p className="mt-1 text-xs leading-6 text-muted">{app === 'client' ? '让客户随时看到服务进度、财务报表、发票和欠费，减少反复询问；支持资料拍照上传和申报确认。' : '把待办、审批、客户 360、拍照上传和 AI 助手装进口袋，外勤和征期也能高效处理。'}</p><div className="mt-4 grid gap-2 sm:grid-cols-2">{(app === 'client' ? ['财务报表与利润表', '发票开具进度', '申报进度与回执', '合同与欠费', '资料拍照上传', 'AI 财税问答'] : ['今日待办与优先级', '开票/申报审批', '客户 360', '拍照上传票据', '风险处置', 'AI 草稿与审计']).map((item) => <div key={item} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-muted"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {item}</div>)}</div><div className="mt-4 flex gap-2"><button onClick={() => setAiOpen(true)} className="h-8 rounded-lg bg-brand-50 px-3 text-[10px] font-medium text-brand-700">打开 AI 助手</button><button onClick={() => navigate('/app/org/mobile')} className="h-8 rounded-lg border border-line px-3 text-[10px] text-muted">查看开通记录</button></div></Card>
        <div className="grid gap-3 sm:grid-cols-3"><Card className="p-4"><div className="text-[10px] text-muted">已开通企业</div><div className="mt-2 text-2xl font-semibold text-ink">38</div><div className="mt-1 text-[9px] text-emerald-600">共 54 户</div></Card><Card className="p-4"><div className="text-[10px] text-muted">员工激活</div><div className="mt-2 text-2xl font-semibold text-ink">14</div><div className="mt-1 text-[9px] text-muted">共 18 人</div></Card><Card className="p-4"><div className="text-[10px] text-muted">最近登录</div><div className="mt-2 text-sm font-semibold text-ink">今天 10:22</div><div className="mt-1 text-[9px] text-muted">企业主 · 连保国</div></Card></div>
      </div>
      <div className="flex justify-center xl:justify-end">
        <div className="relative w-[360px] rounded-[44px] border-[10px] border-slate-900 bg-slate-900 p-1 shadow-2xl">
          <div className="overflow-hidden rounded-[34px] bg-white">
            <div className="flex items-center justify-between bg-white px-5 pt-3 text-[9px] text-slate-500"><span>9:41</span><div className="flex items-center gap-1"><span>5G</span><span>100%</span></div></div>
            <div className="bg-gradient-to-br from-brand-500 to-orange-400 px-5 pb-6 pt-4 text-white">
              <div className="flex items-center justify-between"><div><div className="text-[10px] text-white/70">{app === 'client' ? '河北恒锦科技有限公司' : '云帆财税 · 张敏'}</div><div className="mt-1 text-base font-semibold">{app === 'client' ? '你好，连保国' : '今天有 4 项待办'}</div></div><div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15"><Bell className="h-4 w-4" /></div></div>
              <div className="mt-4 rounded-2xl bg-white/15 p-3 backdrop-blur"><div className="flex items-center justify-between text-[10px]"><span>{app === 'client' ? '11 月申报进度' : '征期剩余'}</span><StatusBadge tone="amber">{app === 'client' ? '待申报' : '10 天'}</StatusBadge></div><div className="mt-2 flex items-end justify-between"><span className="text-2xl font-semibold">{app === 'client' ? '70%' : '38/54'}</span><span className="text-[9px] text-white/70">{app === 'client' ? '3 项已完成，1 项待确认' : '已申报客户'}</span></div><ProgressBar value={app === 'client' ? 70 : 70.4} className="mt-2 bg-white/20" tone="brand" /></div>
            </div>
            <div className="min-h-[420px] bg-canvas px-4 py-4">
              {tab === 'home' && (app === 'client' ? <ClientHome onAi={() => setAiOpen(true)} /> : <StaffHome />)}
              {tab === 'reports' && <ClientReports />}
              {tab === 'invoices' && <ClientInvoices />}
              {tab === 'messages' && <MobileMessages />}
              {tab === 'me' && <MobileMe app={app} />}
              {tab === 'clients' && <StaffClients />}
              {tab === 'approvals' && <StaffApprovals />}
            </div>
            <div className="flex items-center justify-around border-t border-line bg-white px-2 py-2">{tabs.map((item) => <button key={item.key} onClick={() => setTab(item.key)} className={cn('flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-[8px]', tab === item.key ? 'text-brand-600' : 'text-slate-400')}><item.icon className="h-4 w-4" />{item.label}</button>)}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
}

function ClientHome({ onAi }: { onAi: () => void }) {
  return <div className="space-y-3"><div className="grid grid-cols-3 gap-2">{[['报表', '利润表'], ['发票', '12 份'], ['合同', '1 份']].map(([label, value]) => <div key={label} className="rounded-xl bg-white p-2.5 text-center shadow-sm"><div className="text-[9px] text-muted">{label}</div><div className="mt-1 text-[11px] font-semibold text-ink">{value}</div></div>)}</div><div className="rounded-xl bg-white p-3 shadow-sm"><div className="flex items-center justify-between"><span className="text-[10px] font-semibold text-ink">本月经营概览</span><span className="text-[8px] text-brand-600">查看详情</span></div><div className="mt-2 flex items-end justify-between"><div><div className="text-[8px] text-muted">营业收入</div><div className="mt-1 text-lg font-semibold text-ink">¥125.0万</div></div><div className="text-right"><div className="text-[8px] text-muted">净利润</div><div className="mt-1 text-lg font-semibold text-emerald-600">¥21.8万</div></div></div><ProgressBar value={17.5} className="mt-2" tone="green" /><div className="mt-1 text-[8px] text-muted">净利率 17.5%</div></div><button onClick={onAi} className="flex w-full items-center gap-2 rounded-xl border border-brand-100 bg-brand-50/70 p-3 text-left"><div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500 text-white"><Sparkles className="h-3.5 w-3.5" /></div><div className="flex-1"><div className="text-[9px] font-semibold text-brand-800">有 1 个申报待确认</div><div className="mt-0.5 text-[8px] text-brand-600">让 AI 帮你解释需要确认的内容</div></div><ChevronRight className="h-3 w-3 text-brand-400" /></button><div className="rounded-xl bg-white p-3 shadow-sm"><div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-semibold text-ink">待办</span><span className="text-[8px] text-muted">2 项</span></div>{['确认 11 月增值税申报', '上传 12 月银行流水'].map((item) => <div key={item} className="flex items-center gap-2 border-t border-line py-2 text-[9px] text-muted first:border-0"><span className="h-1.5 w-1.5 rounded-full bg-brand-400" />{item}</div>)}</div></div>
}

function StaffHome() {
  return <div className="space-y-3"><div className="grid grid-cols-3 gap-2">{[['待办', '4'], ['审批', '2'], ['风险', '6']].map(([label, value]) => <div key={label} className="rounded-xl bg-white p-2.5 text-center shadow-sm"><div className="text-[9px] text-muted">{label}</div><div className="mt-1 text-lg font-semibold text-ink">{value}</div></div>)}</div>{[['完成 11 月增值税申报', '河北恒锦科技 · 今天 18:00', '高'], ['审批数电专票草稿', '邯郸松旗科技 · 今天 16:00', '高'], ['补录 10 月银行流水', '锦荣物流 · 明天 12:00', '中'], ['跟进 2 期欠费', '扬川贸易 · 今天 15:00', '高']].map(([title, desc, priority]) => <div key={title} className="rounded-xl bg-white p-3 shadow-sm"><div className="flex items-start justify-between"><div><div className="text-[9px] font-semibold text-ink">{title}</div><div className="mt-0.5 text-[8px] text-muted">{desc}</div></div><StatusBadge tone={priority === '高' ? 'red' : 'amber'}>{priority}</StatusBadge></div></div>)}<div className="rounded-xl border border-brand-100 bg-brand-50/70 p-3"><div className="flex items-center gap-2 text-[9px] font-semibold text-brand-800"><Sparkles className="h-3.5 w-3.5" /> AI 建议：先处理 3 户高风险申报</div><div className="mt-1 text-[8px] text-brand-600">点击查看助手生成的补救清单</div></div></div>
}

function ClientReports() {
  const { toast } = useAppStore()
  return <div className="space-y-3"><div className="rounded-xl bg-white p-3 shadow-sm"><div className="flex items-center justify-between"><span className="text-[10px] font-semibold text-ink">2026 年 11 月利润表</span><StatusBadge tone="green">已结账</StatusBadge></div>{[['营业收入', '1,250,000'], ['营业成本', '860,000'], ['管理费用', '82,400'], ['净利润', '218,640']].map(([label, value], index) => <div key={label} className={cn('flex items-center justify-between border-t border-line py-2 text-[9px]', index === 3 && 'font-semibold')}><span className="text-muted">{label}</span><span className="text-ink">¥{value}</span></div>)}</div><div className="rounded-xl bg-white p-3 shadow-sm"><div className="mb-2 text-[10px] font-semibold text-ink">近 6 个月收入</div><div className="flex h-24 items-end gap-2">{[42, 56, 48, 68, 62, 78].map((height, index) => <div key={index} className="flex flex-1 flex-col items-center gap-1"><div className="w-full rounded-t bg-brand-400" style={{ height: `${height}%` }} /><span className="text-[7px] text-muted">{index + 7}月</span></div>)}</div></div><button onClick={() => toast({ title: 'PDF 报表已生成', description: '生产环境将通过云档案下载', tone: 'success' })} className="flex w-full items-center justify-center gap-1 rounded-xl bg-white py-2.5 text-[9px] font-medium text-brand-600 shadow-sm"><FileText className="h-3 w-3" /> 下载 PDF 报表</button></div>
}

function ClientInvoices() {
  return <div className="space-y-2">{[['数电专票', '¥125,000.00', '已开具', '2026-12-02'], ['数电普票', '¥86,000.00', '待审批', '2026-12-04'], ['数电专票', '¥320,000.00', '已开具', '2026-12-03']].map(([type, amount, status, date]) => <div key={type + date} className="rounded-xl bg-white p-3 shadow-sm"><div className="flex items-center justify-between"><span className="text-[9px] font-semibold text-ink">{type}</span><StatusBadge>{status}</StatusBadge></div><div className="mt-1 text-lg font-semibold text-ink">{amount}</div><div className="mt-0.5 text-[8px] text-muted">{date} · 河北恒锦科技有限公司</div></div>)}</div>
}

function StaffClients() {
  return <div className="space-y-2">{['河北恒锦科技有限公司|A|服务中', '邯郸松旗科技有限公司|A|服务中', '邯郸市伟鸿贸易有限公司|B|服务中', '邯郸扬川贸易有限公司|C|流失预警'].map((row) => { const cells = row.split('|'); return <div key={cells[0]} className="flex items-center gap-2 rounded-xl bg-white p-3 shadow-sm"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-[10px] font-semibold text-brand-600">{cells[0].slice(0, 1)}</div><div className="min-w-0 flex-1"><div className="truncate text-[9px] font-semibold text-ink">{cells[0]}</div><div className="mt-0.5 text-[8px] text-muted">等级 {cells[1]} · {cells[2]}</div></div><ChevronRight className="h-3 w-3 text-slate-300" /></div> })}</div>
}

function StaffApprovals() {
  const { toast } = useAppStore()
  return <div className="space-y-2">{['数电专票 ¥86,000.00|邯郸松旗科技|待审批', '11 月增值税申报|河北恒锦科技|待确认', '合同续签 HT-2027-001|今派教育|待审核'].map((row) => { const cells = row.split('|'); return <div key={cells[0]} className="rounded-xl bg-white p-3 shadow-sm"><div className="flex items-center justify-between"><div className="text-[9px] font-semibold text-ink">{cells[0]}</div><StatusBadge tone="amber">{cells[2]}</StatusBadge></div><div className="mt-1 text-[8px] text-muted">{cells[1]}</div><div className="mt-2 flex gap-2"><button onClick={() => toast({ title: '审批已通过', description: cells[0], tone: 'success' })} className="h-6 flex-1 rounded-md bg-brand-500 text-[8px] font-medium text-white">批准</button><button onClick={() => toast({ title: '审批已拒绝', description: cells[0], tone: 'info' })} className="h-6 flex-1 rounded-md border border-line text-[8px] text-muted">拒绝</button></div></div> })}</div>
}

function MobileMessages() {
  return <div className="space-y-2">{[['系统通知', '11 月申报任务已分派给你', '今天 09:12'], ['客户消息', '连保国：请帮忙确认一下这个月的税', '昨天 16:40'], ['风险提醒', '扬川贸易税负率异常，需要处置', '12-04 09:12']].map(([type, text, time]) => <div key={type} className="rounded-xl bg-white p-3 shadow-sm"><div className="flex items-center justify-between"><span className="text-[9px] font-semibold text-ink">{type}</span><span className="text-[7px] text-muted">{time}</span></div><div className="mt-1 text-[8px] leading-4 text-muted">{text}</div></div>)}</div>
}

function MobileMe({ app }: { app: 'client' | 'staff' }) {
  return <div className="space-y-2"><div className="rounded-xl bg-white p-3 shadow-sm"><div className="flex items-center gap-2"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">{app === 'client' ? '连' : '张'}</div><div><div className="text-[9px] font-semibold text-ink">{app === 'client' ? '连保国' : '张敏'}</div><div className="text-[8px] text-muted">{app === 'client' ? '河北恒锦科技有限公司' : '云帆财税 · 高级会计'}</div></div></div></div>{['账号与安全', '消息设置', '帮助与客服', '关于财税云台'].map((item) => <div key={item} className="flex items-center justify-between rounded-xl bg-white px-3 py-2.5 text-[9px] text-muted shadow-sm"><span>{item}</span><ChevronRight className="h-3 w-3 text-slate-300" /></div>)}</div>
}

type AiSettingsForm = {
  provider: string
  baseUrl: string
  model: string
  apiKey: string
  temperature: number
  maxTokens: number
}

const providerPresets: Record<string, { baseUrl: string; model: string }> = {
  ollama: { baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2:7b-instruct' },
  deepseek: { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
}

export function AiPage() {
  const { aiMessages, addAiMessage, decideAiAction, setAiOpen, toast } = useAppStore()
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [status, setStatus] = useState<AiStatusApi | null>(null)
  const [statusLoading, setStatusLoading] = useState(true)
  const [actions, setActions] = useState<AiActionApi[]>([])
  const [conversations, setConversations] = useState<AiConversationApi[]>([])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [config, setConfig] = useState<AiConfigApi | null>(null)
  const [form, setForm] = useState<AiSettingsForm>({ provider: 'auto', baseUrl: '', model: '', apiKey: '', temperature: 0.2, maxTokens: 1200 })
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<AiConfigTestApi | null>(null)
  const [probing, setProbing] = useState(false)

  const refreshStatus = async (probe = false) => {
    try {
      const next = await getAiStatusApi(probe)
      setStatus(next)
      return next
    } catch (error) {
      toast({ title: 'AI 状态检测失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
      return null
    } finally {
      setStatusLoading(false)
    }
  }

  const refreshActions = async () => {
    try {
      setActions(await listAiActionsApi())
    } catch {
      // 审批队列失败不影响聊天
    }
  }

  const refreshConversations = async () => {
    try {
      setConversations(await getAiConversationsApi())
    } catch {
      // 历史对话失败不影响当前聊天
    }
  }

  useEffect(() => {
    void refreshStatus()
    void refreshActions()
    void refreshConversations()
  }, [])

  const openSettings = async () => {
    setSettingsOpen(true)
    setTestResult(null)
    try {
      const current = await getAiConfigApi()
      setConfig(current)
      const selected = ['auto', 'ollama', 'deepseek'].includes(current.mode) ? current.mode : current.provider
      setForm({ provider: selected, baseUrl: current.baseUrl, model: current.model, apiKey: '', temperature: current.temperature, maxTokens: current.maxTokens })
    } catch (error) {
      toast({ title: '读取 AI 配置失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const changeProvider = (provider: string) => {
    const preset = providerPresets[provider]
    setForm((current) => ({
      ...current,
      provider,
      ...(preset || {}),
    }))
    setTestResult(null)
  }

  const saveSettings = async () => {
    setSaving(true)
    try {
      const saved = await saveAiConfigApi({
        provider: form.provider,
        baseUrl: form.baseUrl,
        model: form.model,
        temperature: Number(form.temperature),
        maxTokens: Number(form.maxTokens),
        ...(form.apiKey.trim() ? { apiKey: form.apiKey.trim() } : {}),
      })
      setConfig(saved)
      setForm((current) => ({ ...current, apiKey: '' }))
      await refreshStatus()
      toast({ title: 'AI 配置已保存', description: `${saved.providerLabel} · ${saved.model}`, tone: 'success' })
    } catch (error) {
      toast({ title: '保存 AI 配置失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const testSettings = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const result = await testAiConfigApi({
        provider: form.provider === 'auto' ? undefined : form.provider,
        baseUrl: form.baseUrl || undefined,
        model: form.model || undefined,
        apiKey: form.apiKey.trim() || undefined,
      })
      setTestResult(result)
      toast({
        title: result.ok ? `连接正常（${result.latencyMs} ms）` : '连接失败',
        description: result.ok ? `${result.providerLabel} · ${result.reply}` : String(result.error || '请检查模型地址和密钥'),
        tone: result.ok ? 'success' : 'error',
      })
    } catch (error) {
      toast({ title: '连接测试失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally {
      setTesting(false)
    }
  }

  const probeStatus = async () => {
    setProbing(true)
    try {
      const next = await refreshStatus(true)
      if (next) {
        toast({
          title: next.reachable ? `连接正常 · ${next.providerLabel}` : '当前模型不可用',
          description: next.reachable ? `${next.model} 已就绪` : String(next.error || '请打开模型设置检查地址与密钥'),
          tone: next.reachable ? 'success' : 'error',
        })
      }
    } finally {
      setProbing(false)
    }
  }

  const ask = async (question?: string) => {
    const text = (question ?? input).trim()
    if (!text) return
    addAiMessage({ id: `u-${Date.now()}`, role: 'user', content: text })
    setInput('')
    setThinking(true)
    try {
      const conversation = conversationId ? { id: conversationId } : await createAiConversationApi(text.slice(0, 40))
      if (!conversationId) setConversationId(conversation.id)
      const result = await sendAiConversationMessageApi(conversation.id, text)
      const action = result.action
      addAiMessage({
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: result.answer,
        citations: result.citations.map((citation) => ({ title: citation.title, source: citation.source, snippet: citation.snippet })),
        meta: result.meta ? {
          providerLabel: result.meta.providerLabel,
          model: result.meta.model,
          mode: result.meta.mode,
          fallback: result.meta.fallback,
          error: result.meta.error,
        } : undefined,
        action: action ? {
          title: String(action.proposal?.title || 'AI 动作'),
          detail: String(action.proposal?.detail || ''),
          risk: action.riskLevel as '低' | '中' | '高',
          status: '待审批',
          apiId: action.id,
        } : undefined,
      })
      if (action) void refreshActions()
      void refreshConversations()
      if (result.meta?.mode === 'offline') {
        toast({ title: '大模型暂不可用，已退回知识库回答', description: result.meta.error || '请在 AI 设置中检查模型连接', tone: 'warning' })
      }
    } catch (error) {
      addAiMessage({
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: `AI 服务暂时不可用：${error instanceof Error ? error.message : '请稍后重试'}`,
        citations: [],
      })
    } finally {
      setThinking(false)
    }
  }

  const newConversation = () => {
    setConversationId(null)
    useAppStore.setState({ aiMessages: [] })
    setInput('')
  }

  const loadConversation = async (conversation: AiConversationApi) => {
    try {
      const [messages, actionRows] = await Promise.all([
        getAiConversationMessagesApi(conversation.id),
        listAiActionsApi().catch(() => [] as AiActionApi[]),
      ])
      const rows = messages.map((message) => {
        const linked = actionRows.find((action) => action.id === message.actionId)
        return {
          id: message.id,
          role: message.role as 'user' | 'assistant',
          content: message.content,
          citations: message.citations?.map((citation) => ({ title: citation.title, source: citation.source, snippet: citation.snippet })),
          action: linked ? {
            title: String(linked.proposal?.title || linked.toolCode),
            detail: String(linked.proposal?.detail || ''),
            risk: linked.riskLevel as '低' | '中' | '高',
            status: linked.status as '待审批' | '已批准' | '已拒绝',
            apiId: linked.id,
          } : undefined,
        }
      })
      useAppStore.setState({ aiMessages: rows })
      setConversationId(conversation.id)
      setActions(actionRows)
    } catch (error) {
      toast({ title: '加载历史对话失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const decideFromQueue = async (action: AiActionApi, decision: 'approve' | 'reject') => {
    try {
      await decideAiActionApi(action.id, decision)
      await refreshActions()
      toast({ title: decision === 'approve' ? 'AI 动作已批准' : 'AI 动作已拒绝', description: String(action.proposal?.title || action.toolCode), tone: decision === 'approve' ? 'success' : 'info' })
    } catch (error) {
      toast({ title: '审批失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }

  const connected = Boolean(status?.configured)
  const reachable = status?.reachable
  const connectionTone: 'green' | 'amber' | 'red' | 'gray' = statusLoading ? 'gray' : !connected ? 'red' : reachable === false ? 'red' : reachable === true ? 'green' : 'amber'
  const connectionText = statusLoading ? '检测中' : !connected ? '未连接' : reachable === false ? '不可用' : reachable === true ? '已连接' : '已配置'
  const assistantMessages = aiMessages.filter((message) => message.role === 'assistant')
  const citationCount = assistantMessages.reduce((total, message) => total + (message.citations?.length || 0), 0)
  const pendingActions = actions.filter((action) => action.status === '待审批')

  return <div className="animate-fade-up">
    <PageHeader
      eyebrow="AI Agent"
      title="AI 工作台"
      description="已接入本地 Ollama 与 DeepSeek：政策问答、业务数据解释、开票/凭证/申报草稿；所有写操作进入审批链。"
      actions={<>
        <button onClick={openSettings} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink hover:border-brand-300"><Settings2 className="h-4 w-4 text-brand-500" /> AI 设置</button>
        <button onClick={() => setAiOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-xs font-medium text-white"><Sparkles className="h-4 w-4 text-brand-400" /> 打开悬浮助手</button>
      </>}
    />

    <div className="mb-4 grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr]">
      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className={cn('flex h-9 w-9 items-center justify-center rounded-xl', connected && reachable !== false ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500')}>
              {connected && reachable !== false ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            </div>
            <div>
              <div className="text-[10px] text-muted">当前模型</div>
              <div className="text-sm font-semibold text-ink">{status?.configured ? `${status.providerLabel} · ${status.model}` : '尚未连接大模型'}</div>
            </div>
          </div>
          <StatusBadge tone={connectionTone}>{connectionText}</StatusBadge>
        </div>
        <div className="mt-3 truncate text-[10px] text-muted" title={status?.baseUrl}>{status?.baseUrl || '请打开 AI 设置选择本地 Ollama 或 DeepSeek'}</div>
        {status?.error && <div className="mt-2 flex items-start gap-1 text-[10px] leading-4 text-red-600"><CircleAlert className="mt-0.5 h-3 w-3 shrink-0" /> {status.error}</div>}
      </Card>
      <Card className="p-4">
        <div className="flex items-center justify-between"><span className="text-[10px] text-muted">本地 Ollama</span><StatusBadge tone={status?.localAvailable ? 'green' : 'gray'}>{status?.localAvailable ? '可用' : '未启动'}</StatusBadge></div>
        <div className="mt-2 text-sm font-semibold text-ink">{status?.localAvailable ? `${status.localModels.length} 个模型` : '等待启动'}</div>
        <div className="mt-1 truncate text-[9px] text-muted">{status?.localModels?.slice(0, 3).join(' · ') || 'ollama serve 后自动识别'}</div>
      </Card>
      <Card className="p-4">
        <div className="flex items-center justify-between"><span className="text-[10px] text-muted">DeepSeek API</span><StatusBadge tone={status?.hasApiKey ? 'green' : 'gray'}>{status?.hasApiKey ? '已配置密钥' : '未配置'}</StatusBadge></div>
        <div className="mt-2 text-sm font-semibold text-ink">{status?.model?.startsWith('deepseek') ? status.model : 'deepseek-chat'}</div>
        <div className="mt-1 text-[9px] text-muted">失败时可按配置自动回落本地模型</div>
      </Card>
    </div>

    <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
      <Card className="overflow-hidden">
        <div className="border-b border-line p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white"><Bot className="h-5 w-5" /></div><div><div className="text-sm font-semibold text-ink">云台 AI</div><div className="text-[10px] text-muted">{status?.configured ? `推理模型：${status.providerLabel} · ${status.model}` : '未连接模型，回答将退回知识库模板'}</div></div></div>
            <button onClick={probeStatus} disabled={probing} className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[10px] text-muted hover:border-brand-300 disabled:opacity-50"><RefreshCw className={cn('h-3 w-3', probing && 'animate-spin')} /> {probing ? '检测中' : '检测连接'}</button>
          </div>
          <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-[10px] leading-5 text-emerald-800"><ShieldCheck className="mr-1 inline h-3 w-3" /> 安全边界：不自动执行开票、记账、申报、付款；高风险动作双人复核。</div>
        </div>
        <div className="h-[430px] space-y-4 overflow-y-auto p-4">
          {aiMessages.length === 0 && <div className="flex h-full flex-col items-center justify-center text-center"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-500"><Sparkles className="h-6 w-6" /></div><div className="mt-3 text-sm font-semibold text-ink">问政策，也问你的真实业务数据</div><div className="mt-1 max-w-sm text-[11px] leading-5 text-muted">例如“本月申报进度怎么样”“邯郸扬川为什么被标记高风险”“根据合同起草一张开票申请”。</div></div>}
          {aiMessages.map((message) => <div key={message.id} className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div className="max-w-[90%]">
              <div className={cn('rounded-xl px-3.5 py-2.5 text-[11px] leading-6', message.role === 'user' ? 'whitespace-pre-wrap bg-ink text-white' : 'border border-line bg-white text-ink')}>{message.role === 'user' ? message.content : <AiMarkdown>{message.content}</AiMarkdown>}</div>
              {message.role === 'assistant' && message.meta && <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px] text-slate-400"><Cpu className="h-2.5 w-2.5" /> {message.meta.providerLabel} · {message.meta.model}{message.meta.fallback && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700">已自动切换备用模型</span>}{message.meta.mode === 'offline' && <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-600">离线知识库回答</span>}</div>}
              {message.citations && message.citations.length > 0 && <div className="mt-1.5 space-y-1">{message.citations.map((citation) => <div key={citation.title} className="rounded-md bg-slate-50 px-2 py-1.5 text-[9px] leading-4 text-muted ring-1 ring-line"><FileText className="mr-1 inline h-2.5 w-2.5" /><span className="font-medium text-ink">{citation.title}</span> · {citation.source}{citation.snippet && <div className="mt-0.5 line-clamp-2 text-[9px] text-slate-400">{citation.snippet}</div>}</div>)}</div>}
              {message.action && <div className="mt-2 rounded-lg border border-brand-200 bg-brand-50 p-2"><div className="text-[10px] font-semibold text-ink">{message.action.title}</div><div className="mt-0.5 text-[9px] text-muted">{message.action.detail}</div><div className="mt-2 flex items-center gap-1.5">{message.action.status === '待审批' ? <><button onClick={() => decideAiAction(message.id, 'approve')} className="rounded bg-brand-500 px-2 py-1 text-[8px] text-white">批准</button><button onClick={() => decideAiAction(message.id, 'reject')} className="rounded border border-line bg-white px-2 py-1 text-[8px] text-muted">拒绝</button></> : <StatusBadge>{message.action.status}</StatusBadge>}</div><div className="mt-1.5 text-[8px] leading-4 text-muted">批准只记录审批结论；开票、申报等业务操作仍需在对应模块由人工执行。</div></div>}
            </div>
          </div>)}
          {thinking && <div className="flex items-center gap-2 text-[10px] text-muted"><div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Sparkles className="h-4 w-4 animate-pulse-soft" /></div> 正在读取业务快照、检索知识库并调用模型…</div>}
        </div>
        <div className="border-t border-line p-3">
          <div className="mb-2 flex flex-wrap gap-1.5">{['本月申报进度怎么样？', '哪些客户有逾期应收和高风险？', '小规模纳税人增值税有什么优惠？', '根据合同生成一张开票草稿'].map((suggestion) => <button key={suggestion} onClick={() => ask(suggestion)} disabled={thinking} className="rounded-full border border-line bg-white px-2.5 py-1 text-[9px] text-muted hover:border-brand-300 hover:text-brand-600 disabled:opacity-50">{suggestion}</button>)}</div>
          <div className="flex items-center gap-2">
            <input value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) ask() }} placeholder="问政策、客户数据或让 AI 起草动作…" className="h-10 flex-1 rounded-lg border border-line px-3 text-xs outline-none focus:border-brand-400" />
            <button onClick={() => ask()} disabled={thinking || !input.trim()} className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500 text-white disabled:opacity-50"><ArrowUp className="h-4 w-4" /></button>
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title="AI 引擎" description="本地 Ollama 与 DeepSeek 可随时切换，配置保存在租户设置中。" action={<button onClick={openSettings} className="text-[10px] font-medium text-brand-600">修改配置</button>} />
          <div className="space-y-2 p-4">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-[10px] text-muted">运行模式</span><span className="text-[10px] font-medium text-ink">{status?.mode === 'auto' ? '自动选择' : '手动指定'}</span></div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-[10px] text-muted">本地模型</span><span className="max-w-[60%] truncate text-[10px] font-medium text-ink">{status?.localAvailable ? status.localModels.slice(0, 2).join(' / ') : '未检测到'}</span></div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-[10px] text-muted">DeepSeek 密钥</span><span className="text-[10px] font-medium text-ink">{status?.hasApiKey ? '已配置（掩码保护）' : '未配置'}</span></div>
            <div className="flex gap-2 pt-1"><Button size="sm" variant="outline" className="flex-1" onClick={probeStatus} disabled={probing}><RefreshCw className={cn('h-3 w-3', probing && 'animate-spin')} /> {probing ? '检测中' : '测试当前模型'}</Button><Button size="sm" className="flex-1" onClick={openSettings}><Settings2 className="h-3 w-3" /> 模型设置</Button></div>
          </div>
        </Card>

        <Card>
          <CardHeader title="最近对话" description="会话和消息已落库，切换页面后仍可继续。" action={<button onClick={newConversation} className="text-[10px] font-medium text-brand-600">新对话</button>} />
          <div className="max-h-52 divide-y divide-line overflow-y-auto">
            {conversations.map((conversation) => <button key={conversation.id} onClick={() => loadConversation(conversation)} className={cn('flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left hover:bg-slate-50', conversation.id === conversationId && 'bg-brand-50/60')}>
              <span className="min-w-0 flex-1 truncate text-[10px] text-ink">{conversation.title || '未命名对话'}</span>
              <span className="shrink-0 text-[8px] text-slate-400">{conversation.updatedAt.slice(5, 16).replace('T', ' ')}</span>
            </button>)}
            {conversations.length === 0 && <div className="px-5 py-6 text-center text-[10px] text-muted">暂无历史对话，发送第一条问题后自动保存。</div>}
          </div>
        </Card>

        <Card>
          <CardHeader title="可读取的业务数据" description="AI 回答会实时读取当前租户的业务快照，不读取其他租户。" />
          <div className="grid grid-cols-2 gap-2 p-4">{['客户与合同', '应收与逾期', '销项/进项发票', '申报任务', '风险事件', '账套与结账', '固定资产', '工资与个税'].map((tool) => <div key={tool} className="rounded-lg bg-slate-50 p-2.5 text-[10px] text-muted"><CheckCircle2 className="mr-1 inline h-3 w-3 text-emerald-500" /> {tool}</div>)}</div>
        </Card>

        <Card>
          <CardHeader title="审批队列" description={`${pendingActions.length} 个动作等待审批；批准只记录结论，不自动写业务单据`} action={<button onClick={() => void refreshActions()} className="text-[10px] text-muted hover:text-brand-600"><RefreshCw className="h-3 w-3" /></button>} />
          <div className="divide-y divide-line">
            {actions.slice(0, 6).map((action) => <div key={action.id} className="px-5 py-3">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate text-[10px] font-medium text-ink">{String(action.proposal?.title || action.toolCode)}</div><div className="mt-0.5 line-clamp-2 text-[9px] leading-4 text-muted">{String(action.proposal?.detail || action.toolCode)}</div></div><StatusBadge tone={action.riskLevel === '高' ? 'red' : action.riskLevel === '中' ? 'amber' : 'green'}>风险 {action.riskLevel}</StatusBadge></div>
              <div className="mt-2 flex items-center gap-1.5">{action.status === '待审批' ? <><button onClick={() => decideFromQueue(action, 'approve')} className="rounded bg-brand-500 px-2 py-1 text-[8px] text-white">批准</button><button onClick={() => decideFromQueue(action, 'reject')} className="rounded border border-line bg-white px-2 py-1 text-[8px] text-muted">拒绝</button></> : <StatusBadge tone={action.status === '已批准' ? 'green' : 'gray'}>{action.status}</StatusBadge>}<span className="ml-auto text-[8px] text-slate-400">{action.createdAt.slice(0, 19).replace('T', ' ')}</span></div>
            </div>)}
            {actions.length === 0 && <div className="px-5 py-8 text-center text-[10px] text-muted">暂无审批动作。让 AI 起草开票、申报预检或催收任务后会出现在这里。</div>}
          </div>
        </Card>

        <Card className="p-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-slate-50 p-2.5"><div className="text-[9px] text-muted">本轮问答</div><div className="mt-1 text-lg font-semibold text-ink">{assistantMessages.length}</div></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><div className="text-[9px] text-muted">引用知识</div><div className="mt-1 text-lg font-semibold text-ink">{citationCount}</div></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><div className="text-[9px] text-muted">待审批</div><div className="mt-1 text-lg font-semibold text-amber-600">{pendingActions.length}</div></div>
          </div>
        </Card>
      </div>
    </div>

    <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="AI 模型设置" description="支持本地 Ollama 和 DeepSeek（OpenAI 兼容接口）。API Key 使用服务端密钥加密后保存，不会回传到页面。"
      footer={<><Button variant="outline" onClick={() => setSettingsOpen(false)}>关闭</Button><Button variant="outline" onClick={testSettings} disabled={testing}><Wifi className="h-4 w-4" /> {testing ? '测试中…' : '测试连接'}</Button><Button onClick={saveSettings} disabled={saving}><Save className="h-4 w-4" /> {saving ? '保存中…' : '保存配置'}</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="mb-1 block text-[10px] text-muted">服务商</label><Select value={form.provider} onChange={(event) => changeProvider(event.target.value)}><option value="auto">自动选择（有 DeepSeek Key 优先 DeepSeek，否则本地 Ollama）</option><option value="ollama">本地 Ollama</option><option value="deepseek">DeepSeek</option></Select></div>
          <div><label className="mb-1 block text-[10px] text-muted">模型名称</label><Input value={form.model} onChange={(event) => setForm((current) => ({ ...current, model: event.target.value }))} placeholder="deepseek-chat / qwen2:7b-instruct" list="ai-model-options" /><datalist id="ai-model-options">{status?.localModels?.map((model) => <option key={model} value={model} />)}</datalist></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-[10px] text-muted">接口地址（OpenAI 兼容 /v1）</label><Input value={form.baseUrl} onChange={(event) => setForm((current) => ({ ...current, baseUrl: event.target.value }))} placeholder="http://127.0.0.1:11434/v1" /></div>
          <div className="sm:col-span-2"><label className="mb-1 block text-[10px] text-muted">API Key（仅 DeepSeek/OpenAI 兼容服务需要）</label><Input type="password" value={form.apiKey} onChange={(event) => setForm((current) => ({ ...current, apiKey: event.target.value }))} placeholder={config?.hasApiKey ? `已配置 ${config.apiKeyMasked}，留空表示不修改` : 'sk-…'} /><div className="mt-1 flex items-center gap-1 text-[9px] text-muted"><KeyRound className="h-2.5 w-2.5" /> 本地 Ollama 无需密钥；DeepSeek Key 可在 platform.deepseek.com 创建。</div></div>
          <div><label className="mb-1 block text-[10px] text-muted">温度（0-1.5）</label><Input type="number" min="0" max="1.5" step="0.1" value={form.temperature} onChange={(event) => setForm((current) => ({ ...current, temperature: Number(event.target.value) }))} /></div>
          <div><label className="mb-1 block text-[10px] text-muted">最大输出 tokens</label><Input type="number" min="64" max="4096" step="64" value={form.maxTokens} onChange={(event) => setForm((current) => ({ ...current, maxTokens: Number(event.target.value) }))} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="soft" onClick={() => changeProvider('ollama')}><Cpu className="h-3 w-3" /> 使用本地 Ollama</Button>
          <Button size="sm" variant="soft" onClick={() => changeProvider('deepseek')}><Sparkles className="h-3 w-3" /> 使用 DeepSeek</Button>
          <Button size="sm" variant="outline" onClick={() => changeProvider('auto')}>自动选择</Button>
        </div>
        <div className="rounded-xl border border-line bg-slate-50 p-3 text-[10px] leading-5 text-muted">
          <div>本地 Ollama 地址默认 <code className="rounded bg-white px-1">http://127.0.0.1:11434/v1</code>，可用模型由 <code className="rounded bg-white px-1">ollama list</code> 自动读取。</div>
          <div>DeepSeek 地址 <code className="rounded bg-white px-1">https://api.deepseek.com/v1</code>，模型 <code className="rounded bg-white px-1">deepseek-chat</code>。</div>
          <div>保存后立即生效；若远程模型不可用，自动模式下会回落到本地 Ollama，并在回答下方标注。</div>
        </div>
        {testResult && <div className={cn('rounded-xl border p-3 text-[10px] leading-5', testResult.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700')}>
          <div className="flex items-center gap-1 font-semibold">{testResult.ok ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />} {testResult.ok ? '连接正常' : '连接失败'} · {testResult.providerLabel} · {testResult.model} · {testResult.latencyMs} ms</div>
          <div className="mt-1">模型回复：{testResult.reply || '—'}</div>
          {testResult.error && <div className="mt-1">错误：{testResult.error}</div>}
        </div>}
      </div>
    </Modal>
  </div>
}
