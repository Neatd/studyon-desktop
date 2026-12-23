import { useRef, useState } from 'react'
import { Button, Card, Empty } from '../../components/ui'
import { confirmDialog } from '../../components/Modal'
import { toast } from '../../components/toast'
import { ingestFile } from '../../lib/ingest'
import { deleteDocument, type DocumentRow } from '../../lib/repo'

/** 튜터가 근거로 삼을 내 자료 */
export function DocsPanel({ docs, scope, setScope }: { docs: DocumentRow[]; scope: number[] | null; setScope: (s: number[] | null) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<string | null>(null)

  const add = async (files: FileList | null) => {
    if (!files) return
    for (const f of Array.from(files)) {
      try {
        setStatus(`${f.name}: 여는 중`)
        const r = await ingestFile(f, null, (m) => setStatus(`${f.name}: ${m}`))
        toast(`${f.name} 추가 (${r.pages}쪽, 조각 ${r.chunks}개)`)
      } catch (e) {
        toast(`${f.name}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    setStatus(null)
    if (input.current) input.current.value = ''
  }

  const inScope = (id: number) => scope === null || scope.includes(id)
  const toggle = (id: number) => {
    const current = scope ?? docs.map((d) => d.id)
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id]
    setScope(next.length === docs.length ? null : next)
  }

  return (
    <Card
      title="내 자료"
      action={
        <Button variant="secondary" onClick={() => input.current?.click()} disabled={!!status}>
          + 추가
        </Button>
      }
    >
      <input ref={input} type="file" accept=".pdf,.txt,.md" multiple hidden onChange={(e) => add(e.target.files)} />
      {status && <p className="mb-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700">{status}</p>}
      {docs.length === 0 ? (
        <Empty>전공서 요약, 기출 해설, 정리 노트 PDF 를 넣으면 그 내용을 근거로 답해요.</Empty>
      ) : (
        <>
          <p className="mb-2 text-xs text-slate-500">체크한 자료에서만 찾아요.</p>
          <ul className="flex flex-col gap-1">
            {docs.map((d) => (
              <li key={d.id} className="group flex items-start gap-2 rounded-lg px-1 py-1.5 hover:bg-slate-50">
                <input type="checkbox" className="mt-1 accent-indigo-600" checked={inScope(d.id)} onChange={() => toggle(d.id)} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-slate-800" title={d.file_name}>
                    {d.title}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {d.kind === 'pdf' ? `${d.pages}쪽` : '텍스트'} · {d.chars >= 1000 ? `${(d.chars / 1000).toFixed(0)}천 자` : `${d.chars}자`}
                  </div>
                </div>
                <button
                  type="button"
                  className="text-xs text-slate-400 opacity-0 hover:text-rose-600 group-hover:opacity-100"
                  onClick={async () => (await confirmDialog(`"${d.title}" 을(를) 자료에서 뺄까요?`, { ok: '삭제', danger: true })) && deleteDocument(d.id)}
                >
                  삭제
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">자료는 이 컴퓨터 안에만 저장돼요. 글자가 있는 PDF 만 읽을 수 있어요 (스캔본 제외).</p>
    </Card>
  )
}
