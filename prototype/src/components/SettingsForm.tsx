import { useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { getSettingApi, putSettingApi } from '../lib/api'
import { useAppStore } from '../store'
import { StatusBadge, Toggle } from './ui'

export function SettingsForm({ settingKey, title, description, items, toggles }: {
  settingKey: string
  title: string
  description: string
  items: { label: string; value: string }[]
  toggles: string[]
}) {
  const { toast } = useAppStore()
  const [states, setStates] = useState<boolean[]>(() => toggles.map(() => true))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getSettingApi(settingKey).then((setting) => {
      const saved = setting.value?.toggles
      if (Array.isArray(saved) && saved.length === toggles.length) setStates(saved.map(Boolean))
    }).catch(() => {})
  }, [settingKey, toggles.length])

  const save = async () => {
    setSaving(true)
    try {
      await putSettingApi(settingKey, { toggles: states, items })
      toast({ title: '设置已保存', description: title, tone: 'success' })
    } catch (error) {
      toast({ title: '保存失败', description: error instanceof Error ? error.message : '请稍后重试', tone: 'error' })
    } finally { setSaving(false) }
  }

  return <div className="animate-fade-up">
    <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-line bg-white p-4">
      <div><h2 className="text-sm font-semibold text-ink">{title}</h2><p className="mt-1 text-[10px] leading-5 text-muted">{description}</p></div>
      <div className="flex items-center gap-2"><StatusBadge tone="green">后端持久化</StatusBadge><button onClick={save} disabled={saving} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-[10px] font-medium text-white disabled:opacity-60"><CheckCircle2 className="h-3.5 w-3.5" /> {saving ? '保存中…' : '保存设置'}</button></div>
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">{items.map((item) => <div key={item.label} className="flex items-center justify-between py-3.5"><span className="text-xs text-muted">{item.label}</span><span className="max-w-[55%] text-right text-xs font-medium text-ink">{item.value}</span></div>)}</div>
      <div className="space-y-3 rounded-xl border border-line bg-white p-4">{toggles.map((label, index) => <div key={label} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"><span className="text-xs text-ink">{label}</span><Toggle checked={states[index]} onChange={(value) => setStates((current) => current.map((item, i) => i === index ? value : item))} /></div>)}</div>
    </div>
  </div>
}
