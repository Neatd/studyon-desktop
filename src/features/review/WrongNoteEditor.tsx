import { useState } from 'react'
import { Button, Input, Select } from '../../components/ui'
import { Field, Modal, confirmDialog } from '../../components/Modal'
import { toast } from '../../components/toast'
import { addWrongNote, deleteWrongNote, updateWrongNote, type Subject, type WrongNote, type WrongNoteInput } from '../../lib/repo'

export const REASONS = ['개념을 몰랐음', '헷갈렸음', '암기 부족', '문제를 잘못 읽음', '계산·작성 실수', '시간 부족']
const AREA = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

export function WrongNoteEditor({ note, initial, subjects, onClose }: { note?: WrongNote; initial?: Partial<WrongNoteInput>; subjects: Subject[]; onClose: () => void }) {
  const base = note ?? initial ?? {}
  const [question, setQuestion] = useState(base.question ?? '')
  const [mine, setMine] = useState(base.my_answer ?? '')
  const [correct, setCorrect] = useState(base.correct_answer ?? '')
  const [explanation, setExplanation] = useState(base.explanation ?? '')
  const [reason, setReason] = useState(base.reason ?? '')
  const [source, setSource] = useState(base.source ?? '')
  const [subjectId, setSubjectId] = useState(String(base.subject_id ?? ''))

  const input = (): WrongNoteInput => ({
    subject_id: subjectId ? Number(subjectId) : null,
    question: question.trim(),
    my_answer: mine.trim(),
    correct_answer: correct.trim(),
    explanation: explanation.trim(),
    reason,
    source: source.trim(),
  })
  const save = async () => {
    if (!question.trim()) return
    if (note) await updateWrongNote(note.id, { ...input(), mastered: note.mastered })
    else await addWrongNote(input())
    toast(note ? '고쳤어요' : '오답 노트에 적었어요')
    onClose()
  }
  const remove = async () => {
    if (note && (await confirmDialog('이 오답 노트를 지울까요?', { ok: '삭제', danger: true }))) {
      await deleteWrongNote(note.id)
      onClose()
    }
  }

  return (
    <Modal
      title={note ? '오답 노트 수정' : '오답 노트 쓰기'}
      width="max-w-2xl"
      onClose={onClose}
      footer={
        <>
          {note && (
            <Button variant="danger" className="mr-auto" onClick={remove}>
              삭제
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button disabled={!question.trim()} onClick={save}>
            저장
          </Button>
        </>
      }
    >
      <Field label="문제">
        <textarea autoFocus className={AREA} rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="문제를 그대로 옮기거나 요약해 적어요" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="내 답">
          <textarea className={AREA} rows={3} value={mine} onChange={(e) => setMine(e.target.value)} />
        </Field>
        <Field label="정답">
          <textarea className={AREA} rows={3} value={correct} onChange={(e) => setCorrect(e.target.value)} />
        </Field>
      </div>
      <Field label="해설 · 다시 볼 포인트">
        <textarea className={AREA} rows={3} value={explanation} onChange={(e) => setExplanation(e.target.value)} />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="틀린 이유">
          <Select className="w-full" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">고르기</option>
            {REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
        <Field label="과목">
          <Select className="w-full" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">과목 없음</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="출처">
          <Input className="w-full" value={source} onChange={(e) => setSource(e.target.value)} placeholder="예: 2025 기출 A-7" />
        </Field>
      </div>
    </Modal>
  )
}
