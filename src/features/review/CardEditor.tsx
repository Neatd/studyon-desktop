import { useState } from 'react'
import { Button, Select } from '../../components/ui'
import { Field, Modal, confirmDialog } from '../../components/Modal'
import { toast } from '../../components/toast'
import { addCards, deleteCard, updateCard, type CardRow, type Subject } from '../../lib/repo'
import { toDateKey } from '../../lib/time'

const AREA = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

export function CardEditor({ card, initial, subjects, onClose }: {
  card?: CardRow
  initial?: { front: string; back: string; subject_id: number | null; source: string }
  subjects: Subject[]
  onClose: () => void
}) {
  const [front, setFront] = useState(card?.front ?? initial?.front ?? '')
  const [back, setBack] = useState(card?.back ?? initial?.back ?? '')
  const [subjectId, setSubjectId] = useState(String(card?.subject_id ?? initial?.subject_id ?? ''))
  const [suspended, setSuspended] = useState(!!card?.suspended)
  const ok = front.trim() && back.trim()

  const save = async (again: boolean) => {
    if (!ok) return
    const sid = subjectId ? Number(subjectId) : null
    if (card) {
      await updateCard(card.id, { subject_id: sid, front: front.trim(), back: back.trim(), suspended: suspended ? 1 : 0 })
      toast('카드를 고쳤어요')
      onClose()
      return
    }
    await addCards([{ subject_id: sid, front: front.trim(), back: back.trim(), source: initial?.source ?? '' }], toDateKey(new Date()))
    toast('카드를 만들었어요. 오늘 복습에 들어가요')
    if (again) {
      setFront('')
      setBack('')
    } else onClose()
  }
  const remove = async () => {
    if (card && (await confirmDialog('이 카드와 복습 기록을 지울까요?', { ok: '삭제', danger: true }))) {
      await deleteCard(card.id)
      onClose()
    }
  }

  return (
    <Modal
      title={card ? '카드 수정' : '카드 만들기'}
      onClose={onClose}
      footer={
        <>
          {card && (
            <Button variant="danger" className="mr-auto" onClick={remove}>
              삭제
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          {!card && (
            <Button variant="secondary" disabled={!ok} onClick={() => save(true)}>
              저장하고 하나 더
            </Button>
          )}
          <Button disabled={!ok} onClick={() => save(false)}>
            저장
          </Button>
        </>
      }
    >
      <Field label="앞면 (질문)">
        <textarea autoFocus className={AREA} rows={3} value={front} onChange={(e) => setFront(e.target.value)} placeholder="예: 교착상태가 발생하기 위한 네 가지 조건은?" />
      </Field>
      <Field label="뒷면 (답)" hint="**굵게**, 목록(-), 표 같은 마크다운을 쓸 수 있어요.">
        <textarea className={AREA} rows={5} value={back} onChange={(e) => setBack(e.target.value)} placeholder="상호 배제, 점유와 대기, 비선점, 순환 대기" />
      </Field>
      <div className="flex items-end gap-4">
        <Field label="과목">
          <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">과목 없음</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        {card && (
          <label className="mb-5 flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" className="accent-indigo-600" checked={suspended} onChange={(e) => setSuspended(e.target.checked)} />
            복습에서 잠시 빼기
          </label>
        )}
      </div>
    </Modal>
  )
}
