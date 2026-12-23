import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG as cfg, displaySeconds, focusTotal, initialTimer, pause, skipBreak, start, tick } from './timer'

const MIN = 60_000

describe('timer', () => {
  it('일시정지한 시간은 집중 시간에 넣지 않는다', () => {
    let s = start(initialTimer('free'), 0)
    s = pause(s, 10 * MIN)
    expect(focusTotal(s, 30 * MIN)).toBe(600)
    s = start(s, 30 * MIN)
    expect(focusTotal(s, 35 * MIN)).toBe(900)
    expect(displaySeconds(s, 35 * MIN, cfg)).toBe(900)
  })

  it('뽀모도로: 25분이 지나면 휴식으로 넘어가고, 휴식은 집중 시간이 아니다', () => {
    let s = start(initialTimer('pomodoro'), 0)
    expect(displaySeconds(s, 5 * MIN, cfg)).toBe(20 * 60)
    const r = tick(s, 25 * MIN, cfg)
    expect(r.event).toBe('focusDone')
    s = r.state
    expect(s.phase).toBe('break')
    expect(s.rounds).toBe(1)
    expect(focusTotal(s, 28 * MIN)).toBe(25 * 60)
    const r2 = tick(s, 30 * MIN, cfg)
    expect(r2.event).toBe('breakDone')
    expect(r2.state.phase).toBe('focus')
    expect(focusTotal(r2.state, 40 * MIN)).toBe(35 * 60)
  })

  it('단계가 안 끝났으면 그대로', () => {
    const s = start(initialTimer('pomodoro'), 0)
    expect(tick(s, 10 * MIN, cfg)).toEqual({ state: s, event: null })
  })

  it('휴식 건너뛰기', () => {
    let s = tick(start(initialTimer('pomodoro'), 0), 25 * MIN, cfg).state
    s = skipBreak(s, 26 * MIN)
    expect(s.phase).toBe('focus')
    expect(displaySeconds(s, 26 * MIN, cfg)).toBe(25 * 60)
  })
})
