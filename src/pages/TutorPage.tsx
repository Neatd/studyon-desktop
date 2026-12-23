import { Card } from '../components/ui'
import { PageHeader } from '../components/PageHeader'

const NEXT = [
  '내 PDF·노트를 넣으면 그 자료를 근거로 답하는 튜터',
  '답변마다 근거가 된 자료와 페이지 표시',
  '컴퓨터 사양에 맞는 모델을 추천하고, 처음 한 번만 내려받기',
  'LLM 을 꺼도 나머지 기능은 그대로 사용',
]

export function TutorPage() {
  return (
    <>
      <PageHeader title="튜터" desc="내 컴퓨터에서 돌아가는 로컬 LLM 튜터예요." />
      <Card title="다음 업데이트에서 열려요">
        <p className="mb-4 text-sm text-slate-600">
          지금 버전은 자세 교정, 타이머, 플래너, 기록까지 들어 있어요. 튜터는 llama.cpp 를 앱에 넣는 작업이 끝나면 추가됩니다.
        </p>
        <ul className="flex flex-col gap-2 text-sm text-slate-700">
          {NEXT.map((x) => (
            <li key={x} className="flex gap-2">
              <span className="text-indigo-500">•</span>
              {x}
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
