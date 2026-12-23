/** 튜터 프롬프트 만들기와 답 정리 (순수 함수) */

export interface Source {
  n: number
  title: string
  page: number
  text: string
}

export interface Turn {
  role: 'user' | 'assistant'
  content: string
}

export const SYSTEM_BASE =
  '너는 중등 정보·컴퓨터 교사 임용시험을 준비하는 학생을 돕는 튜터야. 항상 한국어로, 핵심부터 차근차근 설명해. ' +
  '용어는 전공서에서 쓰는 표현을 쓰고, 필요하면 예시나 표, 의사코드를 곁들여. 확실하지 않은 내용은 추측하지 말고 모른다고 말해.'

const SYSTEM_SOURCES =
  ' 사용자가 [자료]를 주면 그 자료를 근거로 답하고, 근거가 된 문장 끝에 [1]처럼 자료 번호를 붙여. ' +
  '자료에 답이 없으면 먼저 "자료에서 찾지 못했어요."라고 말한 뒤, 일반 지식으로 짧게 보충하고 그 부분 앞에 (일반 지식)이라고 표시해.'

/** 대화 기록은 최근 것만, 자료는 마지막 질문에만 붙인다 (작은 모델의 문맥 길이를 아끼려고) */
export function buildMessages(history: Turn[], question: string, sources: Source[], maxHistory = 6): { role: string; content: string }[] {
  const msgs: { role: string; content: string }[] = [{ role: 'system', content: SYSTEM_BASE + (sources.length ? SYSTEM_SOURCES : '') }]
  for (const t of history.slice(-maxHistory)) msgs.push({ role: t.role, content: t.content })
  const body = sources.length
    ? `[자료]\n${sources.map((s) => `[${s.n}] ${s.title} ${s.page}쪽\n${s.text}`).join('\n\n')}\n\n[질문]\n${question}`
    : question
  msgs.push({ role: 'user', content: body })
  return msgs
}

/** 생각 모드 모델이 남기는 <think> 블록은 화면에 보이지 않게 지운다 (스트리밍 중 닫히지 않은 것도) */
export function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/^\s+/, '')
}

/** 답에서 실제로 인용한 자료 번호 */
export function citedNumbers(text: string): number[] {
  return [...new Set([...text.matchAll(/\[(\d{1,2})\]/g)].map((m) => Number(m[1])))].sort((a, b) => a - b)
}

/** 첫 질문으로 대화 제목 만들기 */
export function threadTitle(question: string): string {
  const t = question.replace(/\s+/g, ' ').trim()
  return t.length > 28 ? `${t.slice(0, 28).trimEnd()}…` : t || "새 대화"
}

export const QUICK_PROMPTS: { label: string; text: string }[] = [
  { label: '개념 설명', text: '다음 개념을 정의, 동작 원리, 예시, 자주 헷갈리는 점 순서로 설명해 줘: ' },
  { label: '기출 스타일 문제', text: '다음 주제로 임용 기출 스타일 문제 3개(기입형 1, 서술형 2)를 만들고, 마지막에 모범 답안과 채점 기준을 따로 적어 줘. 주제: ' },
  { label: '요약 정리', text: '다음 내용을 시험 직전에 볼 수 있게 핵심 키워드 중심으로 요약해 줘: ' },
  { label: '비교표', text: '다음 개념들을 비교표로 정리하고 차이점을 한 줄씩 설명해 줘: ' },
  { label: '내 답안 첨삭', text: '아래는 내가 쓴 서술형 답안이야. 빠진 키워드, 틀린 부분, 고쳐 쓴 답안을 알려 줘.\n[문제]\n\n[내 답안]\n' },
]
