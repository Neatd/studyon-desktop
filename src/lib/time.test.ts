import { describe, expect, it } from 'vitest'
import { addDays, daysUntil, ddayLabel, formatClock, formatDuration, startOfWeek, toDateKey } from './time'

describe('time', () => {
  it('날짜 키', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
  it('주의 시작은 월요일', () => {
    expect(toDateKey(startOfWeek(new Date(2026, 11, 23)))).toBe('2026-12-21') // 수요일
    expect(toDateKey(startOfWeek(new Date(2026, 11, 27)))).toBe('2026-12-21') // 일요일
    expect(toDateKey(startOfWeek(new Date(2026, 11, 21)))).toBe('2026-12-21') // 월요일
  })
  it('월말을 넘기는 날짜 더하기', () => {
    expect(toDateKey(addDays(new Date(2026, 11, 30), 3))).toBe('2027-01-02')
  })
  it('D-day', () => {
    const today = new Date(2026, 11, 23, 23, 50)
    expect(daysUntil('2026-12-23', today)).toBe(0)
    expect(daysUntil('2027-11-21', today)).toBe(333)
    expect(ddayLabel(0)).toBe('D-DAY')
    expect(ddayLabel(10)).toBe('D-10')
    expect(ddayLabel(-2)).toBe('D+2')
  })
  it('시간 표시', () => {
    expect(formatDuration(59)).toBe('0분')
    expect(formatDuration(3600)).toBe('1시간')
    expect(formatDuration(3900)).toBe('1시간 5분')
    expect(formatClock(1500)).toBe('25:00')
    expect(formatClock(3723)).toBe('1:02:03')
  })
})
