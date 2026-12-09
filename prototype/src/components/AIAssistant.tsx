import { useState } from 'react'
import { ArrowUp, Bot, Check, ExternalLink, FileText, ShieldCheck, Sparkles, X } from 'lucide-react'
import { useAppStore } from '../store'
import { createAiConversationApi, sendAiConversationMessageApi } from '../lib/api'
import { Button, Drawer, StatusBadge } from './ui'
import { cn } from '../lib/cn'
import { AiMarkdown } from './AiMarkdown'

const suggestions = [
  '解释邯郸扬川的税负率异常',
  '根据合同生成一张开票草稿',
  '检查 11 月申报数据是否完整',
  '查询最新的小规模纳税人优惠',
]

export function AIAssistant() {
  const { aiOpen, setAiOpen, aiMessages, addAiMessage, apiMode, decideAiAction } = useAppStore()
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)

  const ask = async (question: string) => {
    if (!question.trim()) return
    addAiMessage({ id: `u-${Date.now()}`, role: 'user', content: question })
    setInput('')
    setThinking(true)
    try {
      const conversation = conversationId ? { id: conversationId } : await createAiConversationApi(question.slice(0, 40))
      if (!conversationId) setConversationId(conversation.id)
      const result = await sendAiConversationMessageApi(conversation.id, question)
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

  return (
    <Drawer open={aiOpen} onClose={() => setAiOpen(false)} title="财税 AI 助手" description="政策问答 · 数据解释 · 开票/凭证/申报草稿 · 写操作需人工审批" width="max-w-[520px]"
      footer={<div className="flex w-full items-center gap-2"><div className="relative flex-1"><input value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') ask(input) }} placeholder="问问政策、客户数据或让 AI 起草动作…" className="h-10 w-full rounded-xl border border-line bg-white px-3 pr-10 text-xs outline-none focus:border-brand-400" /><button onClick={() => ask(input)} className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white hover:bg-brand-600"><ArrowUp className="h-4 w-4" /></button></div></div>}>
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-2.5 text-[11px] leading-5 text-emerald-800">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <div><b>安全边界：</b>AI 只生成建议和草稿，开票、记账、申报、付款等写操作必须经人工审批；高风险动作需要双人复核。</div>
      </div>
      <div className="space-y-4">
        {aiMessages.map((message) => (
          <div key={message.id} className={cn('flex gap-2.5', message.role === 'user' && 'justify-end')}>
            {message.role === 'assistant' && <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Bot className="h-4 w-4" /></div>}
            <div className={cn('max-w-[92%]', message.role === 'user' && 'order-first')}>
              <div className={cn('rounded-xl px-3.5 py-2.5 text-xs leading-6', message.role === 'user' ? 'whitespace-pre-wrap bg-ink text-white' : 'border border-line bg-white text-ink')}>
                {message.role === 'user' ? message.content : <AiMarkdown>{message.content}</AiMarkdown>}
              </div>
              {message.role === 'assistant' && message.meta && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px] text-slate-400">
                  <span>{message.meta.providerLabel} · {message.meta.model}</span>
                  {message.meta.fallback && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700">已自动切换备用模型</span>}
                  {message.meta.mode === 'offline' && <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-600">离线知识库回答</span>}
                </div>
              )}
              {message.citations && message.citations.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {message.citations.map((citation) => (
                    <span key={citation.title} title={citation.snippet} className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-1 text-[9px] text-muted ring-1 ring-line"><FileText className="h-2.5 w-2.5" /> {citation.title} <ExternalLink className="h-2.5 w-2.5" /></span>
                  ))}
                </div>
              )}
              {message.action && (
                <div className="mt-2 rounded-xl border border-brand-200 bg-brand-50/60 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div><div className="text-[11px] font-semibold text-ink">{message.action.title}</div><div className="mt-1 text-[10px] leading-5 text-muted">{message.action.detail}</div></div>
                    <StatusBadge tone={message.action.risk === '高' ? 'red' : message.action.risk === '中' ? 'amber' : 'green'}>风险 {message.action.risk}</StatusBadge>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    {message.action.status === '待审批' ? (
                      <>
                        <Button size="sm" onClick={() => decideAiAction(message.id, 'approve')}><Check className="h-3 w-3" /> 批准</Button>
                        <Button size="sm" variant="outline" onClick={() => decideAiAction(message.id, 'reject')}>拒绝</Button>
                      </>
                    ) : <StatusBadge tone={message.action.status === '已批准' ? 'green' : 'gray'}>{message.action.status}</StatusBadge>}
                  </div>
                  <div className="mt-1.5 text-[9px] leading-4 text-muted">批准只记录审批结论；开票、申报等业务操作仍需在对应模块由人工执行。</div>
                </div>
              )}
            </div>
          </div>
        ))}
        {thinking && <div className="flex items-center gap-2 text-[11px] text-muted"><div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Sparkles className="h-4 w-4 animate-pulse-soft" /></div> 正在检索政策库和业务数据…</div>}
      </div>
      <div className="mt-6">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">试试这样问</div>
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((suggestion) => <button key={suggestion} onClick={() => ask(suggestion)} className="rounded-full border border-line bg-white px-2.5 py-1.5 text-[10px] text-muted hover:border-brand-300 hover:text-brand-600">{suggestion}</button>)}
        </div>
      </div>
    </Drawer>
  )
}
