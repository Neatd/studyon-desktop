/** 플래너 계산 (순수 함수 → 단위 테스트) */
import { addDays, parseDateKey, toDateKey } from './time'

export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly'
export const REPEAT_LABELS: Record<Repeat, string> = {
  none: '반복 안 함',
  daily: '매일',
  weekdays: '평일마다',
  weekly: '매주 같은 요일',
}

/** 반복 규칙으로 만들 날짜들. until 포함, 최대 366개 */
export function repeatDates(rule: Repeat, startKey: string, untilKey: string): string[] {
  if (rule === 'none') return [startKey]
  const start = parseDateKey(startKey)
  const until = parseDateKey(untilKey)
  const out: string[] = []
  for (let d = start; d <= until && out.length < 366; d = addDays(d, 1)) {
    const wd = d.getDay()
    if (rule === 'daily') out.push(toDateKey(d))
    else if (rule === 'weekdays' && wd >= 1 && wd <= 5) out.push(toDateKey(d))
    else if (rule === 'weekly' && wd === start.getDay()) out.push(toDateKey(d))
  }
  return out
}

export interface RangePart {
  date: string
  from: number
  to: number
}

/**
 * 1~total 범위를 start~end 사이 공부하는 날에 고르게 나눈다.
 * 나머지는 앞쪽 날에 하나씩 더 준다 (뒤로 갈수록 복습 여유).
 */
export function splitRange(total: number, startKey: string, endKey: string, skipWeekdays: number[] = []): RangePart[] {
  if (total <= 0) return []
  const days: string[] = []
  for (let d = parseDateKey(startKey); d <= parseDateKey(endKey); d = addDays(d, 1)) {
    if (!skipWeekdays.includes(d.getDay())) days.push(toDateKey(d))
  }
  if (days.length === 0) return []
  const n = Math.min(days.length, total)
  const base = Math.floor(total / n)
  const extra = total % n
  const parts: RangePart[] = []
  let next = 1
  for (let i = 0; i < n; i++) {
    const size = base + (i < extra ? 1 : 0)
    parts.push({ date: days[i], from: next, to: next + size - 1 })
    next += size
  }
  return parts
}

/** "1~10장" / "11장" */
export function rangeLabel(p: RangePart, unit: string): string {
  return p.from === p.to ? `${p.from}${unit}` : `${p.from}~${p.to}${unit}`
}

/** "09:30" + 50분 → "10:20" (자정 넘으면 24시 이후 표기 없이 잘라냄) */
export function endTime(start: string, minutes: number): string {
  const [h, m] = start.split(':').map(Number)
  const total = Math.min(h * 60 + m + minutes, 24 * 60 - 1)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/** 월간 달력 칸: 그 달을 포함하는 월요일 시작 6주(42칸) */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7
  const start = addDays(first, -offset)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}
