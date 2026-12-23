/** 다른 화면에서 튜터에게 질문을 넘긴다 (예: 오답 노트 → "튜터에게 묻기") */
export const ASK_TUTOR = 'studyon:ask-tutor'
export function askTutor(text: string) {
  window.dispatchEvent(new CustomEvent<string>(ASK_TUTOR, { detail: text }))
}
