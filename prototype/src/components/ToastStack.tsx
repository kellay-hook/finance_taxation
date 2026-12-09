import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { useAppStore } from '../store'
import { cn } from '../lib/cn'

export function ToastStack() {
  const { toasts, dismissToast } = useAppStore()
  return (
    <div className="fixed right-5 top-[70px] z-[60] flex w-[340px] flex-col gap-2">
      {toasts.map((toast) => {
        const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'warning' || toast.tone === 'error' ? AlertTriangle : Info
        return (
          <div key={toast.id} className={cn('flex items-start gap-2.5 rounded-xl border bg-white p-3 shadow-float animate-fade-up', toast.tone === 'success' ? 'border-emerald-200' : toast.tone === 'warning' || toast.tone === 'error' ? 'border-amber-200' : 'border-line')}>
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', toast.tone === 'success' ? 'text-emerald-500' : toast.tone === 'warning' || toast.tone === 'error' ? 'text-amber-500' : 'text-blue-500')} />
            <div className="min-w-0 flex-1"><div className="text-xs font-semibold text-ink">{toast.title}</div>{toast.description && <div className="mt-0.5 text-[10px] leading-5 text-muted">{toast.description}</div>}</div>
            <button onClick={() => dismissToast(toast.id)} className="rounded p-0.5 text-slate-400 hover:bg-slate-100"><X className="h-3 w-3" /></button>
          </div>
        )
      })}
    </div>
  )
}
