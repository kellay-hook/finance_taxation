import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useEffect } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { cn } from '../lib/cn'

export function Button({ className, variant = 'primary', size = 'md', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' | 'soft'
  size?: 'sm' | 'md' | 'lg'
}) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' && 'bg-brand-500 text-white shadow-sm hover:bg-brand-600',
        variant === 'secondary' && 'bg-ink text-white hover:bg-slate-800',
        variant === 'ghost' && 'text-muted hover:bg-slate-100 hover:text-ink',
        variant === 'outline' && 'border border-line bg-white text-ink hover:border-brand-300 hover:text-brand-600',
        variant === 'soft' && 'bg-brand-50 text-brand-700 hover:bg-brand-100',
        variant === 'danger' && 'bg-red-500 text-white hover:bg-red-600',
        size === 'sm' && 'h-8 px-3 text-xs',
        size === 'md' && 'h-9 px-4 text-sm',
        size === 'lg' && 'h-11 px-5 text-sm',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-xl border border-line bg-white shadow-card', className)}>{children}</div>
}

export function CardHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 border-b border-line px-5 py-4', className)}>
      <div>
        <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
        {description && <p className="mt-1 text-xs leading-5 text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

const statusTone = (status: string): 'green' | 'amber' | 'red' | 'blue' | 'gray' | 'violet' => {
  if (/已申报|已收款|执行中|已开具|已认证|已勾选|已过账|服务中|正常|在职|已支付|已批准|已关闭|已完成|启用|成功/.test(status)) return 'green'
  if (/待审批|待确认|待收款|部分收款|进行中|申报中|审核中|试用中|处理中|待接受|待办|待提交|待支付|审核中/.test(status)) return 'amber'
  if (/已逾期|未申报|申报失败|异常|欠费|已停用|高|已拒绝|已流失|失败|已终止/.test(status)) return 'red'
  if (/低|已红冲|已作废|已审核|已核销|已忽略|待开发/.test(status)) return 'blue'
  if (/中|预警|即将到期/.test(status)) return 'violet'
  return 'gray'
}

export function StatusBadge({ children, tone, dot = true, className }: { children: ReactNode; tone?: 'green' | 'amber' | 'red' | 'blue' | 'gray' | 'violet'; dot?: boolean; className?: string }) {
  const text = String(children)
  const resolved = tone || statusTone(text)
  const classes = {
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-700 ring-amber-200',
    red: 'bg-red-50 text-red-700 ring-red-200',
    blue: 'bg-blue-50 text-blue-700 ring-blue-200',
    gray: 'bg-slate-50 text-slate-600 ring-slate-200',
    violet: 'bg-violet-50 text-violet-700 ring-violet-200',
  }[resolved]
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset', classes, className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  )
}

export function PageHeader({ eyebrow, title, description, actions, meta }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode; meta?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        {eyebrow && <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">{eyebrow}</div>}
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">{description}</p>}
        {meta && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({ label, value, hint, icon, trend, tone = 'orange' }: { label: string; value: ReactNode; hint?: string; icon: ReactNode; trend?: string; tone?: 'orange' | 'blue' | 'green' | 'violet' | 'red' | 'amber' }) {
  const tones = {
    orange: 'bg-brand-50 text-brand-600',
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    violet: 'bg-violet-50 text-violet-600',
    red: 'bg-red-50 text-red-600',
    amber: 'bg-amber-50 text-amber-600',
  }
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-muted">{label}</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-ink">{value}</div>
          {(hint || trend) && <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">{trend && <span className="font-medium text-emerald-600">{trend}</span>}{hint}</div>}
        </div>
        <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl', tones[tone])}>{icon}</div>
      </div>
    </Card>
  )
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/10', className)} {...props} />
}

export function SearchInput({ className, placeholder = '搜索企业名称、税号或编号', value, onChange }: { className?: string; placeholder?: string; value?: string; onChange?: (value: string) => void }) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <Input className="pl-9" placeholder={placeholder} value={value} onChange={(event) => onChange?.(event.target.value)} />
    </div>
  )
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn('relative', className)}>
      <select className={cn('h-9 w-full appearance-none rounded-lg border border-line bg-white px-3 pr-8 text-sm text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/10')} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  )
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('min-h-24 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/10', className)} {...props} />
}

export function Tabs({ items, value, onChange, variant = 'line', className }: { items: { key: string; label: string; badge?: string }[]; value: string; onChange: (key: string) => void; variant?: 'line' | 'pill'; className?: string }) {
  if (variant === 'pill') {
    return (
      <div className={cn('inline-flex rounded-lg bg-slate-100 p-1', className)}>
        {items.map((item) => (
          <button key={item.key} onClick={() => onChange(item.key)} className={cn('rounded-md px-3 py-1.5 text-xs font-medium transition', value === item.key ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink')}>
            {item.label}{item.badge && <span className="ml-1 text-brand-600">{item.badge}</span>}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className={cn('flex items-center gap-6 border-b border-line', className)}>
      {items.map((item) => (
        <button key={item.key} onClick={() => onChange(item.key)} className={cn('relative -mb-px flex items-center gap-1.5 border-b-2 py-3 text-sm font-medium transition', value === item.key ? 'border-brand-500 text-brand-600' : 'border-transparent text-muted hover:text-ink')}>
          {item.label}
          {item.badge && <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] text-brand-700">{item.badge}</span>}
        </button>
      ))}
    </div>
  )
}

export function Modal({ open, onClose, title, description, children, footer, width = 'max-w-2xl' }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return
    const handler = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" className={cn('relative max-h-[90vh] w-full overflow-hidden rounded-2xl bg-white shadow-float', width)}>
        <div className="flex items-start justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {description && <p className="mt-1 text-xs text-muted">{description}</p>}
          </div>
          <button className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="max-h-[calc(90vh-132px)] overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line bg-slate-50/60 px-6 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, title, description, children, footer, width = 'max-w-xl' }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return
    const handler = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-950/30 backdrop-blur-[1px]" onClick={onClose} />
      <aside role="dialog" aria-modal="true" className={cn('relative flex h-full w-full flex-col bg-white shadow-float animate-slide-in', width)}>
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {description && <p className="mt-1 text-xs leading-5 text-muted">{description}</p>}
          </div>
          <button className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line bg-slate-50/60 px-6 py-3">{footer}</div>}
      </aside>
    </div>
  )
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">{icon}</div>
      <div className="text-sm font-semibold text-ink">{title}</div>
      {description && <div className="mt-1 max-w-sm text-xs leading-5 text-muted">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ProgressBar({ value, tone = 'brand', className }: { value: number; tone?: 'brand' | 'green' | 'red' | 'blue'; className?: string }) {
  const colors = { brand: 'bg-brand-500', green: 'bg-emerald-500', red: 'bg-red-500', blue: 'bg-blue-500' }
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div className={cn('h-full rounded-full transition-all', colors[tone])} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold text-ink">{title}</h3>{action}</div>
}

export function Avatar({ name, size = 'md', className }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const text = name.slice(0, 1)
  return <div className={cn('flex items-center justify-center rounded-full bg-gradient-to-br from-brand-100 to-brand-200 font-semibold text-brand-700', size === 'sm' && 'h-7 w-7 text-[10px]', size === 'md' && 'h-9 w-9 text-xs', size === 'lg' && 'h-12 w-12 text-base', className)}>{text}</div>
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
      <span className={cn('flex h-4 w-4 items-center justify-center rounded border transition', checked ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-300 bg-white')} onClick={() => onChange(!checked)}>
        {checked && <Check className="h-3 w-3" />}
      </span>
      {label}
    </label>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2">
      <button type="button" onClick={() => onChange(!checked)} className={cn('relative h-5 w-9 rounded-full transition', checked ? 'bg-brand-500' : 'bg-slate-300')}>
        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition', checked ? 'left-4' : 'left-0.5')} />
      </button>
      {label && <span className="text-xs text-muted">{label}</span>}
    </label>
  )
}

export function KeyValue({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return <div className={cn('flex items-start justify-between gap-4 py-2.5', className)}><span className="text-xs text-muted">{label}</span><span className="text-right text-xs font-medium text-ink">{value}</span></div>
}
