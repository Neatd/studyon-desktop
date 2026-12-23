import { useMemo, useState } from 'react'
import { Button, Card, Dot, Empty, Input, Select } from '../components/ui'
import { PageHeader } from '../components/PageHeader'
import { Segmented } from '../components/Segmented'
import { toast } from '../components/toast'
import clsx from '../components/clsx'
import { CardEditor } from '../features/review/CardEditor'
import { ReviewSession } from '../features/review/ReviewSession'
import { REASONS, WrongNoteEditor } from '../features/review/WrongNoteEditor'
import { useData, useNow } from '../lib/hooks'
import {
  addCards,
  linkWrongNoteCard,
  listCards,
  listDueCards,
  listSubjects,
  listWrongNotes,
  updateWrongNote,
  type CardRow,
  type WrongNote,
} from '../lib/repo'
import { askTutor } from '../lib/tutorBus'
import { toDateKey } from '../lib/time'

type Tab = 'today' | 'cards' | 'wrong'

export function ReviewPage() {
  const now = useNow()
  const todayKey = toDateKey(now)
  const [tab, setTab] = useState<Tab>('today')
  const subjects = useData(() => listSubjects(), [], [])
  const due = useData(() => listDueCards(todayKey), [todayKey], [])
  const cards = useData(listCards, [], [])
  const notes = useData(listWrongNotes, [], [])
  const [editingCard, setEditingCard] = useState<CardRow | 'new' | null>(null)
  const [editingNote, setEditingNote] = useState<WrongNote | 'new' | null>(null)

  return (
    <>
      <PageHeader
        title="복습"
        desc="플래시카드는 잊어버릴 때쯤 다시 보여 줘요. 틀린 문제는 오답 노트에 모아 두세요."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setEditingNote('new')}>
              + 오답 노트
            </Button>
            <Button onClick={() => setEditingCard('new')}>+ 카드</Button>
          </div>
        }
      />
      <div className="mb-4">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'today', label: `오늘 복습 ${due.length}` },
            { value: 'cards', label: `카드 ${cards.length}` },
            { value: 'wrong', label: `오답 노트 ${notes.filter((n) => !n.mastered).length}` },
          ]}
        />
      </div>

      {tab === 'today' && <ReviewSession due={due} subjects={subjects} todayKey={todayKey} onNew={() => setEditingCard('new')} />}
      {tab === 'cards' && <CardsTab cards={cards} subjects={subjects} todayKey={todayKey} onEdit={setEditingCard} />}
      {tab === 'wrong' && <WrongTab notes={notes} subjects={subjects} todayKey={todayKey} onEdit={setEditingNote} />}

      {editingCard && (
        <CardEditor card={editingCard === 'new' ? undefined : editingCard} subjects={subjects} onClose={() => setEditingCard(null)} />
      )}
      {editingNote && (
        <WrongNoteEditor note={editingNote === 'new' ? undefined : editingNote} subjects={subjects} onClose={() => setEditingNote(null)} />
      )}
    </>
  )
}

function CardsTab({ cards, subjects, todayKey, onEdit }: { cards: CardRow[]; subjects: { id: number; name: string; color: string }[]; todayKey: string; onEdit: (c: CardRow) => void }) {
  const [q, setQ] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const list = useMemo(
    () =>
      cards.filter(
        (c) => (!subjectId || c.subject_id === Number(subjectId)) && (!q || c.front.includes(q) || c.back.includes(q)),
      ),
    [cards, q, subjectId],
  )
  const hard = cards.filter((c) => c.lapses >= 2).length
  return (
    <Card>
      <div className="mb-4 flex gap-2">
        <Input className="flex-1" placeholder="카드 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">모든 과목</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </div>
      {hard > 0 && <p className="mb-3 text-xs text-rose-600">두 번 이상 틀린 카드가 {hard}장 있어요. 오답 노트로 옮겨 정리해 보세요.</p>}
      {list.length === 0 ? (
        <Empty>카드가 없어요.</Empty>
      ) : (
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
              <th className="w-[38%] py-2 font-medium">앞면</th>
              <th className="py-2 font-medium">뒷면</th>
              <th className="w-24 py-2 font-medium">다음 복습</th>
              <th className="w-16 py-2 font-medium">틀림</th>
            </tr>
          </thead>
          <tbody>
            {list.map((c) => {
              const s = subjects.find((x) => x.id === c.subject_id)
              const days = Math.round((Date.parse(c.due) - Date.parse(todayKey)) / 86_400_000)
              return (
                <tr key={c.id} className={clsx('cursor-pointer border-b border-slate-100 hover:bg-slate-50', c.suspended && 'opacity-40')} onClick={() => onEdit(c)}>
                  <td className="py-2.5 pr-3 align-top">
                    <div className="flex items-start gap-2">
                      <span className="mt-1.5">
                        <Dot color={s?.color ?? '#94a3b8'} />
                      </span>
                      <span className="line-clamp-2 text-slate-800">{c.front}</span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 align-top">
                    <span className="line-clamp-2 text-slate-500">{c.back}</span>
                  </td>
                  <td className="py-2.5 align-top text-slate-600">{c.suspended ? '쉬는 중' : days <= 0 ? '오늘' : `${days}일 뒤`}</td>
                  <td className={clsx('py-2.5 align-top', c.lapses >= 2 ? 'font-semibold text-rose-600' : 'text-slate-500')}>{c.lapses}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Card>
  )
}

function WrongTab({ notes, subjects, todayKey, onEdit }: { notes: WrongNote[]; subjects: { id: number; name: string; color: string }[]; todayKey: string; onEdit: (n: WrongNote) => void }) {
  const [showMastered, setShowMastered] = useState(false)
  const [subjectId, setSubjectId] = useState('')
  const [reason, setReason] = useState('')
  const list = notes.filter((n) => (showMastered || !n.mastered) && (!subjectId || n.subject_id === Number(subjectId)) && (!reason || n.reason === reason))
  const byReason = REASONS.map((r) => ({ r, n: notes.filter((x) => !x.mastered && x.reason === r).length })).filter((x) => x.n > 0)

  const toCard = async (n: WrongNote) => {
    const back = [n.correct_answer, n.explanation].filter(Boolean).join('\n\n') || '(정답을 적어 주세요)'
    const id = await addCards([{ subject_id: n.subject_id, front: n.question, back, source: n.source || '오답 노트' }], todayKey)
    if (id) await linkWrongNoteCard(n.id, id)
    toast('카드로 만들었어요. 오늘 복습에 들어가요')
  }
  const ask = (n: WrongNote) =>
    askTutor(
      `내가 틀린 문제야. 왜 틀렸는지, 정답의 근거가 되는 개념을 설명하고, 비슷한 문제 2개를 내 줘.\n\n[문제]\n${n.question}\n\n[내 답]\n${n.my_answer || '(없음)'}\n\n[정답]\n${n.correct_answer || '(모름)'}`,
    )

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_240px] gap-4">
      <div className="flex flex-col gap-3">
        {list.length === 0 ? (
          <Card>
            <Empty>{notes.length === 0 ? '틀린 문제를 적어 두면 여기 모여요. 튜터의 답안 첨삭에서 바로 넣을 수도 있어요.' : '조건에 맞는 오답 노트가 없어요.'}</Empty>
          </Card>
        ) : (
          list.map((n) => {
            const s = subjects.find((x) => x.id === n.subject_id)
            return (
              <Card key={n.id} className={n.mastered ? 'opacity-50' : ''}>
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {s && (
                    <span className="flex items-center gap-1">
                      <Dot color={s.color} />
                      {s.name}
                    </span>
                  )}
                  {n.reason && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-600">{n.reason}</span>}
                  {n.source && <span>{n.source}</span>}
                  <span className="ml-auto">{n.created_at.slice(0, 10)}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm font-medium text-slate-900">{n.question}</p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg bg-rose-50/60 px-3 py-2">
                    <div className="mb-1 text-[11px] font-medium text-rose-600">내 답</div>
                    <div className="whitespace-pre-wrap text-slate-700">{n.my_answer || '—'}</div>
                  </div>
                  <div className="rounded-lg bg-emerald-50/60 px-3 py-2">
                    <div className="mb-1 text-[11px] font-medium text-emerald-700">정답</div>
                    <div className="whitespace-pre-wrap text-slate-700">{n.correct_answer || '—'}</div>
                  </div>
                </div>
                {n.explanation && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{n.explanation}</p>}
                <div className="mt-3 flex flex-wrap gap-1">
                  <Button variant="ghost" onClick={() => onEdit(n)}>
                    수정
                  </Button>
                  <Button variant="ghost" onClick={() => ask(n)}>
                    튜터에게 묻기
                  </Button>
                  {n.card_id ? (
                    <span className="px-3 py-2 text-xs text-slate-400">카드 있음</span>
                  ) : (
                    <Button variant="ghost" onClick={() => toCard(n)}>
                      카드로 만들기
                    </Button>
                  )}
                  <Button variant="ghost" className="ml-auto" onClick={() => updateWrongNote(n.id, { ...n, mastered: n.mastered ? 0 : 1 })}>
                    {n.mastered ? '다시 보기로' : '익혔어요 ✓'}
                  </Button>
                </div>
              </Card>
            )
          })
        )}
      </div>
      <Card title="모아 보기">
        <div className="flex flex-col gap-2">
          <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">모든 과목</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Select value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">모든 이유</option>
            {REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <input type="checkbox" className="accent-indigo-600" checked={showMastered} onChange={(e) => setShowMastered(e.target.checked)} />
            익힌 것도 보기
          </label>
        </div>
        {byReason.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="mb-2 text-xs font-medium text-slate-500">많이 틀린 이유</div>
            <ul className="flex flex-col gap-1.5 text-sm">
              {byReason
                .sort((a, b) => b.n - a.n)
                .map((x) => (
                  <li key={x.r} className="flex justify-between">
                    <span className="text-slate-700">{x.r}</span>
                    <span className="text-slate-500">{x.n}</span>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </Card>
    </div>
  )
}
