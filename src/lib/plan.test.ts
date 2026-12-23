import { describe, expect, it } from 'vitest'
import { endTime, monthGrid, rangeLabel, repeatDates, splitRange } from './plan'
import { toDateKey } from './time'

describe('plan', () => {
  it('반복 날짜', () => {
    // 2026-12-21 월요일
    expect(repeatDates('none', '2026-12-21', '2027-01-31')).toEqual(['2026-12-21'])
    expect(repeatDates('daily', '2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
    expect(repeatDates('weekdays', '2026-12-25', '2026-12-29')).toEqual(['2026-12-25', '2026-12-28', '2026-12-29'])
    expect(repeatDates('weekly', '2026-12-23', '2027-01-13')).toEqual(['2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13'])
  })

  it('범위 나누기: 고르게, 나머지는 앞쪽에', () => {
    const parts = splitRange(10, '2026-12-21', '2026-12-24')
    expect(parts.map((p) => [p.date, p.from, p.to])).toEqual([
      ['2026-12-21', 1, 3],
      ['2026-12-22', 4, 6],
      ['2026-12-23', 7, 8],
      ['2026-12-24', 9, 10],
    ])
    expect(rangeLabel(parts[0], '장')).toBe('1~3장')
  })

  it('범위 나누기: 쉬는 요일 제외, 날보다 분량이 적으면 앞쪽만', () => {
    // 12-26 토, 12-27 일 제외
    const parts = splitRange(3, '2026-12-25', '2026-12-31', [0, 6])
    expect(parts.map((p) => p.date)).toEqual(['2026-12-25', '2026-12-28', '2026-12-29'])
    expect(parts.every((p) => p.from === p.to)).toBe(true)
    expect(splitRange(5, '2026-12-26', '2026-12-27', [0, 6])).toEqual([])
  })

  it('끝나는 시각', () => {
    expect(endTime('09:30', 50)).toBe('10:20')
    expect(endTime('23:30', 90)).toBe('23:59')
  })

  it('월간 달력은 월요일부터 42칸', () => {
    const g = monthGrid(2026, 11) // 12월
    expect(g).toHaveLength(42)
    expect(toDateKey(g[0])).toBe('2026-11-30')
    expect(g[0].getDay()).toBe(1)
  })
})
