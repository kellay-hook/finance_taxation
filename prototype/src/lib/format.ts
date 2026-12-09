export const currency = (value: number, digits = 2) =>
  `¥${value.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`

export const number = (value: number) => value.toLocaleString('zh-CN')

export const percent = (value: number, digits = 1) => `${value.toFixed(digits)}%`

export const shortDate = (value: string) => value?.slice(5) ?? ''

export const daysUntil = (date: string) => {
  const target = new Date(`${date}T00:00:00+08:00`).getTime()
  const now = new Date('2026-12-05T09:00:00+08:00').getTime()
  return Math.ceil((target - now) / 86400000)
}
