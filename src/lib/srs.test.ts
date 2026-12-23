import { describe, expect, it } from 'vitest'
import { nextLabel, newCardState, parseCards, review } from './srs'

const T = '2026-12-23'

describe('srs', () => {
  it('새 카드: 알맞음 1일 → 3일 → 늘어남', () => {
    let c = newCardState(T)
    c = review(c, 2, T)
    expect(c).toMatchObject({ interval_days: 1, due: '2026-12-24', reps: 1 })
    c = review(c, 2, '2026-12-24')
    expect(c).toMatchObject({ interval_days: 3, due: '2026-12-27', reps: 2 })
    c = review(c, 2, '2026-12-27')
    expect(c.interval_days).toBe(8) // 3 × 2.5 = 7.5 → 8
  })
  it('다시: 처음부터, 오늘 다시, 틀린 횟수 증가', () => {
    let c = review(review(newCardState(T), 2, T), 2, T)
    c = review(c, 0, T)
    expect(c).toMatchObject({ interval_days: 0, due: T, reps: 0, lapses: 1, ease: 2.3 })
  })
  it('쉬움은 더 멀리, 어려움은 덜 멀리, 쉬움 정도 하한', () => {
    const base = { due: T, interval_days: 10, ease: 2.5, reps: 3, lapses: 0 }
    expect(review(base, 3, T).interval_days).toBe(34)
    expect(review(base, 1, T).interval_days).toBe(12)
    expect(review({ ...base, ease: 1.35 }, 1, T).ease).toBe(1.3)
    expect(nextLabel(newCardState(T), 3, T)).toBe('3일')
    expect(nextLabel(base, 3, T)).toBe('1달')
  })
  it('LLM 답에서 카드 뽑기', () => {
    expect(parseCards('카드입니다\n```json\n[{"front":"교착상태 4조건?","back":"상호 배제, 점유 대기, 비선점, 순환 대기"}]\n```')).toEqual([
      { front: '교착상태 4조건?', back: '상호 배제, 점유 대기, 비선점, 순환 대기' },
    ])
    expect(parseCards('Q: LRU 란?\nA: 가장 오래 안 쓴 페이지 교체\nQ: FIFO 문제점?\nA: 벨라디의 모순')).toHaveLength(2)
    expect(parseCards('그냥 글')).toEqual([])
  })
})
