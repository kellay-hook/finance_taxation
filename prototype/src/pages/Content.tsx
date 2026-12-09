import { useEffect, useState } from 'react'
import { BookOpen, CalendarCheck, ExternalLink, LifeBuoy, MessageSquareText, PlayCircle, Search, Send, Sparkles, Video } from 'lucide-react'
import { Card, CardHeader, EmptyState, Input, PageHeader, SearchInput, Select, StatusBadge, Tabs, Textarea } from '../components/ui'
import { aiChatApi, createSupportTicketApi, getKnowledgeApi, getSupportTicketsApi, updateSupportTicketApi } from '../lib/api'
import type { SupportTicketApi } from '../lib/api'
import { useAppStore } from '../store'

export function ContentCenter() {
  const [tab, setTab] = useState('all')
  const [items, setItems] = useState<{ id: string; title: string; content: string; source: string; tags: string[]; version: string }[]>([])
  const { toast } = useAppStore()
  useEffect(() => {
    getKnowledgeApi().then(setItems).catch((error) => toast({ title: '政策库加载失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' }))
  }, [toast])
  const tabs = [{ key: 'all', label: '全部' }, { key: '增值税', label: '增值税' }, { key: '企业所得税', label: '企业所得税' }, { key: '发票', label: '发票' }, { key: '风险', label: '风险' }, { key: '申报', label: '申报' }]
  const filtered = items.filter((item) => tab === 'all' || item.tags.some((tag) => tag.includes(tab)) || item.title.includes(tab))
  return <div className="animate-fade-up"><PageHeader eyebrow="内容中心" title="财税政策与知识库" description="政策、实操和风险指引来自后端知识库，可直接用于 AI 问答。" /><Card><Tabs items={tabs} value={tab} onChange={setTab} className="px-5" /><div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((item) => <Card key={item.id} className="p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-float"><div className="flex items-center justify-between"><StatusBadge tone="blue">知识库</StatusBadge><span className="text-[9px] text-muted">v{item.version}</span></div><div className="mt-3 line-clamp-2 min-h-[40px] text-sm font-semibold leading-5 text-ink">{item.title}</div><p className="mt-2 line-clamp-3 text-[10px] leading-5 text-muted">{item.content}</p><div className="mt-3 flex items-center justify-between border-t border-line pt-3"><span className="truncate text-[9px] text-muted">{item.source}</span><span className="text-[9px] text-brand-600">{item.tags.join(' · ')}</span></div></Card>)}</div>{filtered.length === 0 && <EmptyState icon={<Search className="h-5 w-5" />} title="暂无匹配内容" description="调整分类后再试。" />}</Card></div>
}

export function ContentVideos() {
  return <div className="animate-fade-up"><PageHeader eyebrow="内容中心" title="视频课程" description="视频课程需要外部内容源接入；当前不在后端知识库中。" /><Card><EmptyState icon={<PlayCircle className="h-5 w-5" />} title="暂无视频课程" description="接入课程内容源后会显示在这里。" /></Card></div>
}

export function ContentLive() {
  return <div className="animate-fade-up"><PageHeader eyebrow="内容中心" title="直播回放" description="直播和回放需要外部内容源接入；当前不在后端知识库中。" /><Card><EmptyState icon={<Video className="h-5 w-5" />} title="暂无直播" description="接入直播服务后会显示在这里。" /></Card></div>
}

export function Support() {
  const { toast, setAiOpen } = useAppStore()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [tickets, setTickets] = useState<SupportTicketApi[]>([])
  const [ticketForm, setTicketForm] = useState({ subject: '', content: '', priority: '中' })
  const [messages, setMessages] = useState<{ role: 'agent' | 'user'; text: string; source?: string }[]>([{ role: 'agent', text: '你好，我是财税云台 AI 客服。请描述你遇到的问题，我会查询知识库并给出带来源的回答。涉及开票、申报、付款等写操作时会转人工审批。' }])
  const loadTickets = () => getSupportTicketsApi().then(setTickets).catch(() => setTickets([]))
  useEffect(() => { loadTickets() }, [])
  const createTicket = async () => {
    if (!ticketForm.subject.trim() || !ticketForm.content.trim()) { toast({ title: '请填写工单标题和内容', tone: 'warning' }); return }
    try {
      const created = await createSupportTicketApi(ticketForm)
      setTickets((items) => [created, ...items])
      setTicketForm({ subject: '', content: '', priority: '中' })
      toast({ title: '工单已创建', description: created.subject, tone: 'success' })
    } catch (error) {
      toast({ title: '创建工单失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  const updateTicket = async (ticket: SupportTicketApi, status: string) => {
    try {
      const updated = await updateSupportTicketApi(ticket.id, status)
      setTickets((items) => items.map((item) => item.id === updated.id ? updated : item))
      toast({ title: '工单状态已更新', tone: 'success' })
    } catch (error) {
      toast({ title: '更新工单失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    }
  }
  const send = async () => {
    const text = message.trim()
    if (!text || busy) return
    setMessages((items) => [...items, { role: 'user', text }])
    setMessage('')
    setBusy(true)
    try {
      const response = await aiChatApi(text, 'support')
      setMessages((items) => [...items, { role: 'agent', text: response.answer, source: response.citations.map((item) => item.title).join('、') }])
    } catch (error) {
      setMessages((items) => [...items, { role: 'agent', text: `暂时无法获取知识库回答：${error instanceof Error ? error.message : '请稍后重试'}` }])
      toast({ title: '客服回答失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setBusy(false) }
  }
  return <div className="animate-fade-up"><PageHeader eyebrow="客服与工单" title="AI 财税客服" description="知识库问答、风险解释和操作指引；写操作转人工审批。" /><div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]"><Card><CardHeader title="在线咨询" description="回答来自后端知识库与 AI 服务" action={<StatusBadge tone="green">在线</StatusBadge>} /><div className="h-[420px] space-y-3 overflow-y-auto p-5">{messages.map((item, index) => <div key={index} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-xs leading-6 ${item.role === 'user' ? 'bg-ink text-white' : 'border border-line bg-white text-ink'}`}><div>{item.text}</div>{item.source && <div className="mt-1 text-[9px] text-muted">来源：{item.source}</div>}</div></div>)}</div><div className="flex items-center gap-2 border-t border-line p-3"><Input value={message} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') send() }} placeholder="描述你的问题…" /><button onClick={send} disabled={busy} className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white disabled:opacity-50"><Send className="h-4 w-4" /></button></div></Card><div className="space-y-3"><Card className="p-5"><div className="flex items-center gap-2 text-xs font-semibold text-ink"><LifeBuoy className="h-4 w-4 text-brand-500" /> 常见问题</div><div className="mt-3 space-y-2">{['如何导入旧账期初余额？', '为什么税局登录状态显示未登录？', '如何给客户开通移动端？', 'AI 生成的开票草稿如何审批？'].map((question) => <button key={question} onClick={() => setMessage(question)} className="flex w-full items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-left text-[10px] text-muted hover:text-brand-600"><span>{question}</span><ExternalLink className="h-3 w-3" /></button>)}</div></Card><Card className="p-5"><div className="flex items-center gap-2 text-xs font-semibold text-ink"><MessageSquareText className="h-4 w-4 text-brand-500" /> 提交工单</div><div className="mt-3 space-y-2"><Input value={ticketForm.subject} onChange={(event) => setTicketForm({ ...ticketForm, subject: event.target.value })} placeholder="工单标题" /><Select value={ticketForm.priority} onChange={(event) => setTicketForm({ ...ticketForm, priority: event.target.value })}><option>低</option><option>中</option><option>高</option></Select><Textarea value={ticketForm.content} onChange={(event) => setTicketForm({ ...ticketForm, content: event.target.value })} placeholder="问题描述、客户和期望处理时间…" /><button onClick={createTicket} className="h-8 w-full rounded-lg bg-brand-500 text-[10px] font-medium text-white">提交工单</button></div><div className="mt-4 space-y-2">{tickets.slice(0, 5).map((ticket) => <div key={ticket.id} className="rounded-lg border border-line px-3 py-2.5"><div className="flex items-center justify-between gap-2"><span className="truncate text-[10px] font-medium text-ink">{ticket.subject}</span><StatusBadge tone={ticket.status === '已解决' ? 'green' : ticket.status === '处理中' ? 'blue' : 'amber'}>{ticket.status}</StatusBadge></div><div className="mt-1 line-clamp-2 text-[9px] text-muted">{ticket.content}</div><div className="mt-2 flex gap-2"><button onClick={() => updateTicket(ticket, '处理中')} className="text-[9px] text-brand-600">处理中</button><button onClick={() => updateTicket(ticket, '已解决')} className="text-[9px] text-emerald-600">已解决</button></div></div>)}{tickets.length === 0 && <div className="rounded-lg bg-slate-50 px-3 py-4 text-center text-[9px] text-muted">暂无工单</div>}</div></Card><Card className="p-5"><div className="flex items-center gap-2 text-xs font-semibold text-ink"><Sparkles className="h-4 w-4 text-brand-500" /> AI 财税助手</div><p className="mt-2 text-[10px] leading-5 text-muted">政策问答、风险解释和操作指引，支持引用来源。写操作仍需人工审批。</p><button onClick={() => setAiOpen(true)} className="mt-3 h-8 w-full rounded-lg bg-brand-50 text-[10px] font-medium text-brand-700">打开 AI 助手</button></Card></div></div></div>
}
