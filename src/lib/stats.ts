/** 기록 집계 (순수 함수 → 단위 테스트) */
import type { StudySession } from './repo'

/** 날짜 키별 공부 시간(초). keys 에 있는 날만, 순서대로 */
export function secondsByDay(sessions: Pick<StudySession, 'started_at' | 'focus_sec'>[], keys: string[]): number[] {
  const map = new Map(keys.map((k) => [k, 0]))
  for (const s of sessions) {
    const key = s.started_at.slice(0, 10)
    if (map.has(key)) map.set(key, map.get(key)! + s.focus_sec)
  }
  return keys.map((k) => map.get(k)!)
}

/** 과목 id 별 공부 시간(초). 과목 없음은 null 키 */
export function secondsBySubject(sessions: Pick<StudySession, 'subject_id' | 'focus_sec'>[]): Map<number | null, number> {
  const map = new Map<number | null, number>()
  for (const s of sessions) map.set(s.subject_id, (map.get(s.subject_id) ?? 0) + s.focus_sec)
  return map
}

/** 공부 시간으로 가중한 평균 자세 점수. 측정된 기록이 없으면 null */
export function averagePosture(sessions: Pick<StudySession, 'posture_score' | 'focus_sec'>[]): number | null {
  let sum = 0
  let weight = 0
  for (const s of sessions) {
    if (s.posture_score === null || s.focus_sec <= 0) continue
    sum += s.posture_score * s.focus_sec
    weight += s.focus_sec
  }
  return weight === 0 ? null : Math.round(sum / weight)
}
