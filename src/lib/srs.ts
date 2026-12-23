/**
 * 간격 반복 (SM-2 를 단순화한 방식, Anki 와 비슷)
 *  - 다시(0): 처음부터, 오늘 다시
 *  - 어려움(1): 간격 1.2배, 쉬움 정도 -0.15
 *  - 알맞음(2): 간격 × 쉬움 정도
 *  - 쉬움(3): 간격 × 쉬움 정도 × 1.3, 쉬움 정도 +0.15
 */
import { addDays, parseDateKey, toDateKey } from './time'

export type Rating = 0 | 1 | 2 | 3
export const RATING_LABELS: Record<Rating, string> = { 0: '다시', 1: '어려움', 2: '알맞음', 3: '쉬움' }

export interface CardState {
  due: string
  interval_days: number
  ease: number
  reps: number
  lapses: number
}

export const MIN_EASE = 1.3

export function newCardState(todayKey: string): CardState {
  return { due: todayKey, interval_days: 0, ease: 2.5, reps: 0, lapses: 0 }
}

export function review(card: CardState, rating: Rating, todayKey: string): CardState {
  let { interval_days: iv, ease, reps, lapses } = card
  if (rating === 0) {
    return { due: todayKey, interval_days: 0, ease: Math.max(MIN_EASE, ease - 0.2), reps: 0, lapses: lapses + 1 }
  }
  if (rating === 1) ease = Math.max(MIN_EASE, ease - 0.15)
  if (rating === 3) ease = ease + 0.15

  if (reps === 0) iv = rating === 1 ? 1 : rating === 2 ? 1 : 3
  else if (reps === 1) iv = rating === 1 ? 2 : rating === 2 ? 3 : 6
  else if (rating === 1) iv = Math.max(iv + 1, Math.round(iv * 1.2))
  else if (rating === 2) iv = Math.max(iv + 1, Math.round(iv * ease))
  else iv = Math.max(iv + 1, Math.round(iv * ease * 1.3))

  iv = Math.min(iv, 365)
  return { due: toDateKey(addDays(parseDateKey(todayKey), iv)), interval_days: iv, ease: Math.round(ease * 100) / 100, reps: reps + 1, lapses }
}

/** 버튼 아래에 보여 줄 "다음 복습" 미리보기 */
export function nextLabel(card: CardState, rating: Rating, todayKey: string): string {
  const n = review(card, rating, todayKey).interval_days
  if (n === 0) return '오늘'
  if (n < 30) return `${n}일`
  if (n < 365) return `${Math.round(n / 30)}달`
  return '1년'
}

/** LLM 이 준 글에서 문답 카드 뽑기: JSON 배열이 있으면 그걸, 없으면 "Q: / A:" 줄 */
export function parseCards(text: string): { front: string; back: string }[] {
  const out: { front: string; back: string }[] = []
  const json = text.match(/\[[\s\S]*\]/)
  if (json) {
    try {
      const arr = JSON.parse(json[0]) as unknown[]
      for (const x of arr) {
        if (x && typeof x === 'object') {
          const o = x as Record<string, unknown>
          const front = String(o.front ?? o.q ?? o.question ?? '').trim()
          const back = String(o.back ?? o.a ?? o.answer ?? '').trim()
          if (front && back) out.push({ front, back })
        }
      }
      if (out.length) return out
    } catch {
      // 아래 방식으로 다시 시도
    }
  }
  const re = /(?:^|\n)\s*(?:Q|질문)\s*[:.)]\s*([\s\S]+?)\n\s*(?:A|답)\s*[:.)]\s*([\s\S]+?)(?=\n\s*(?:Q|질문)\s*[:.)]|$)/g
  for (const m of text.matchAll(re)) {
    const front = m[1].trim()
    const back = m[2].trim()
    if (front && back) out.push({ front, back })
  }
  return out
}

export const CARD_PROMPT =
  '아래 내용에서 시험에 나올 만한 핵심을 골라 플래시카드 3~6장을 만들어. 앞면은 짧은 질문, 뒷면은 정확한 답(1~3문장). ' +
  '반드시 JSON 배열만 출력해: [{"front":"질문","back":"답"}]\n\n[내용]\n'
