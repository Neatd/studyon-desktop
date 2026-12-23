/** 날짜·시간 유틸 (모두 사용자 컴퓨터의 현지 시간 기준, 순수 함수) */

const pad = (n: number) => String(n).padStart(2, '0')

/** 2026-12-23 */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 2026-12-23 09:30:00 (SQLite 의 datetime 과 같은 형식) */
export function toDateTime(d: Date): string {
  return `${toDateKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  r.setDate(r.getDate() + n)
  return r
}

/** 그 주의 월요일 */
export function startOfWeek(d: Date): Date {
  const day = (d.getDay() + 6) % 7 // 월=0 … 일=6
  return addDays(d, -day)
}

/** 오늘 기준 남은 날 수. 시험 당일이면 0, 지났으면 음수 */
export function daysUntil(targetKey: string, today: Date): number {
  const a = parseDateKey(toDateKey(today)).getTime()
  const b = parseDateKey(targetKey).getTime()
  return Math.round((b - a) / 86_400_000)
}

export function ddayLabel(days: number): string {
  if (days === 0) return 'D-DAY'
  return days > 0 ? `D-${days}` : `D+${-days}`
}

/** 초 → "1시간 5분" / "12분" / "0분" */
export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const h = Math.floor(m / 60)
  if (h === 0) return `${m}분`
  return m % 60 === 0 ? `${h}시간` : `${h}시간 ${m % 60}분`
}

/** 초 → "25:00" / "1:02:03" */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
export function weekdayLabel(d: Date): string {
  return WEEKDAYS[d.getDay()]
}

/** 12월 23일 (수) */
export function formatDateKo(d: Date): string {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${weekdayLabel(d)})`
}
