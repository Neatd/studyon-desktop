/** 플래너의 "공부 시작" → 공부하기 화면으로 할 일을 넘긴다 */
export interface StartStudy {
  subjectId: number | null
  taskId: number
  title: string
}
export const START_STUDY = 'studyon:start-study'
export function startStudy(detail: StartStudy) {
  window.dispatchEvent(new CustomEvent<StartStudy>(START_STUDY, { detail }))
}
