import { useEffect, useState } from 'react'
import { Button, Select } from '../../components/ui'
import { Modal } from '../../components/Modal'
import { toast } from '../../components/toast'
import { chat } from '../../lib/llm'
import { stripThinking } from '../../lib/prompt'
import { addCards, type Subject } from '../../lib/repo'
import { CARD_PROMPT, parseCards } from '../../lib/srs'
import { toDateKey } from '../../lib/time'

const AREA = 'w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500'

/** 튜터 답에서 LLM 으로 카드 후보를 뽑고, 고친 뒤 골라서 저장 */
export function CardCandidates({ text, source, subjects, llmRunning, onClose }: { text: string; source: string; subjects: Subject[]; llmRunning: boolean; onClose: () => void }) {
  const [items, setItems] = useState<{ front: string; back: string; on: boolean }[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(llmRunning ? 'loading' : 'failed')
  const [subjectId, setSubjectId] = useState('')

  useEffect(() => {
    if (!llmRunning) {
      setItems([{ front: '', back: text.slice(0, 600), on: true }])
      return
    }
    let alive = true
    chat([{ role: 'user', content: CARD_PROMPT + text.slice(0, 4000) }], { temperature: 0.2, maxTokens: 1200 }, () => {})
      .then((out) => {
        if (!alive) return
        const cards = parseCards(stripThinking(out))
        if (cards.length) {
          setItems(cards.map((c) => ({ ...c, on: true })))
          setStatus('ready')
        } else {
          setItems([{ front: '', back: text.slice(0, 600), on: true }])
          setStatus('failed')
        }
      })
      .catch(() => {
        if (!alive) return
        setItems([{ front: '', back: text.slice(0, 600), on: true }])
        setStatus('failed')
      })
    return () => {
      alive = false
    }
  }, [text, llmRunning])

  const update = (i: number, patch: Partial<{ front: string; back: string; on: boolean }>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const picked = items.filter((x) => x.on && x.front.trim() && x.back.trim())

  const save = async () => {
    await addCards(
      picked.map((x) => ({ subject_id: subjectId ? Number(subjectId) : null, front: x.front.trim(), back: x.back.trim(), source })),
      toDateKey(new Date()),
    )
    toast(`카드 ${picked.length}장을 만들었어요. 복습 메뉴에서 볼 수 있어요`)
    onClose()
  }

  return (
    <Modal
      title="답에서 카드 만들기"
      width="max-w-2xl"
      onClose={onClose}
      footer={
        <>
          <Select className="mr-auto" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">과목 없음</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button disabled={picked.length === 0 || status === 'loading'} onClick={save}>
            {picked.length}장 저장
          </Button>
        </>
      }
    >
      {status === 'loading' && <p className="py-8 text-center text-sm text-slate-500">튜터가 핵심을 골라 카드를 만들고 있어요…</p>}
      {status === 'failed' && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {llmRunning ? '자동으로 만들지 못했어요.' : '튜터가 꺼져 있어서 자동으로 만들 수 없어요.'} 앞면을 직접 적어 주세요.
        </p>
      )}
      {status !== 'loading' && (
        <ul className="flex flex-col gap-3">
          {items.map((x, i) => (
            <li key={i} className="flex gap-2">
              <input type="checkbox" className="mt-2 accent-indigo-600" checked={x.on} onChange={(e) => update(i, { on: e.target.checked })} />
              <div className="grid flex-1 grid-cols-2 gap-2">
                <textarea className={AREA} rows={2} placeholder="앞면 (질문)" value={x.front} onChange={(e) => update(i, { front: e.target.value })} />
                <textarea className={AREA} rows={2} placeholder="뒷면 (답)" value={x.back} onChange={(e) => update(i, { back: e.target.value })} />
              </div>
            </li>
          ))}
          <li>
            <button type="button" className="text-xs text-slate-500 hover:text-slate-700" onClick={() => setItems((xs) => [...xs, { front: '', back: '', on: true }])}>
              + 한 장 더
            </button>
          </li>
        </ul>
      )}
    </Modal>
  )
}
