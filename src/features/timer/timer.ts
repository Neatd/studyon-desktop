/**
 * 공부 타이머 상태 (순수 함수). 화면은 0.5초마다 tick 을 불러 시간을 다시 계산한다.
 * 시간은 매 프레임 더하지 않고 시작 시각과의 차이로 구한다 → 창을 내리거나 잠시 멈춰도 정확하다.
 */
export type TimerMode = 'pomodoro' | 'free'
export type Phase = 'focus' | 'break'

export interface TimerConfig {
  focusMin: number
  breakMin: number
}
export const DEFAULT_CONFIG: TimerConfig = { focusMin: 25, breakMin: 5 }

export interface TimerState {
  mode: TimerMode
  phase: Phase
  running: boolean
  /** 지금 이어서 흐르고 있는 구간의 시작 시각(ms) */
  segStart: number | null
  /** 현재 단계에서 지난 구간들까지 흐른 시간(초) */
  phaseSec: number
  /** 끝난 집중 단계들의 합(초). 진행 중인 집중 단계는 focusTotal 에서 더한다 */
  focusSec: number
  /** 이번 공부를 처음 시작한 시각(ms) */
  startedAt: number | null
  /** 뽀모도로 집중 단계를 마친 횟수 */
  rounds: number
}

export const initialTimer = (mode: TimerMode = 'pomodoro'): TimerState => ({
  mode,
  phase: 'focus',
  running: false,
  segStart: null,
  phaseSec: 0,
  focusSec: 0,
  startedAt: null,
  rounds: 0,
})

export function phaseElapsed(s: TimerState, now: number): number {
  return s.phaseSec + (s.running && s.segStart !== null ? Math.max(0, now - s.segStart) / 1000 : 0)
}

export function phaseLength(s: TimerState, cfg: TimerConfig): number {
  return (s.phase === 'focus' ? cfg.focusMin : cfg.breakMin) * 60
}

/** 뽀모도로는 남은 시간, 자유 모드는 흐른 시간 */
export function displaySeconds(s: TimerState, now: number, cfg: TimerConfig): number {
  const e = phaseElapsed(s, now)
  return s.mode === 'pomodoro' ? Math.max(0, phaseLength(s, cfg) - e) : e
}

export function focusTotal(s: TimerState, now: number): number {
  return Math.floor(s.focusSec + (s.phase === 'focus' ? phaseElapsed(s, now) : 0))
}

export function start(s: TimerState, now: number): TimerState {
  if (s.running) return s
  return { ...s, running: true, segStart: now, startedAt: s.startedAt ?? now }
}

export function pause(s: TimerState, now: number): TimerState {
  if (!s.running) return s
  return { ...s, running: false, segStart: null, phaseSec: phaseElapsed(s, now) }
}

export type TimerEvent = 'focusDone' | 'breakDone' | null

/** 뽀모도로 단계가 끝났으면 다음 단계로 넘긴다 (흐름은 멈추지 않음) */
export function tick(s: TimerState, now: number, cfg: TimerConfig): { state: TimerState; event: TimerEvent } {
  if (s.mode !== 'pomodoro' || !s.running) return { state: s, event: null }
  const len = phaseLength(s, cfg)
  if (phaseElapsed(s, now) < len) return { state: s, event: null }
  if (s.phase === 'focus') {
    return {
      state: { ...s, phase: 'break', phaseSec: 0, segStart: now, focusSec: s.focusSec + len, rounds: s.rounds + 1 },
      event: 'focusDone',
    }
  }
  return { state: { ...s, phase: 'focus', phaseSec: 0, segStart: now }, event: 'breakDone' }
}

/** 휴식을 건너뛰고 바로 집중 단계로 */
export function skipBreak(s: TimerState, now: number): TimerState {
  if (s.phase !== 'break') return s
  return { ...s, phase: 'focus', phaseSec: 0, segStart: s.running ? now : null }
}
