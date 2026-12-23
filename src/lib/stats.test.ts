import { describe, expect, it } from 'vitest'
import { averagePosture, secondsByDay, secondsBySubject } from './stats'

const s = (started_at: string, focus_sec: number, subject_id: number | null = 1, posture_score: number | null = null) => ({
  started_at,
  focus_sec,
  subject_id,
  posture_score,
})

describe('stats', () => {
  it('날짜별 합계 (범위 밖은 제외)', () => {
    const rows = [s('2026-12-21 09:00:00', 600), s('2026-12-21 20:00:00', 300), s('2026-12-23 10:00:00', 60), s('2026-12-30 10:00:00', 999)]
    expect(secondsByDay(rows, ['2026-12-21', '2026-12-22', '2026-12-23'])).toEqual([900, 0, 60])
  })
  it('과목별 합계', () => {
    const m = secondsBySubject([s('x', 100, 1), s('x', 50, 2), s('x', 25, 1), s('x', 10, null)])
    expect(m.get(1)).toBe(125)
    expect(m.get(2)).toBe(50)
    expect(m.get(null)).toBe(10)
  })
  it('자세 점수는 공부 시간으로 가중 평균, 미측정은 제외', () => {
    expect(averagePosture([s('x', 3000, 1, 90), s('x', 1000, 1, 50), s('x', 500, 1, null)])).toBe(80)
    expect(averagePosture([s('x', 100, 1, null)])).toBeNull()
  })
})
