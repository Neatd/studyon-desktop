import { useEffect, useMemo, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button, Card, Dot, Select } from '../../components/ui'
import clsx from '../../components/clsx'
import { saveCardReview, type CardRow, type Subject } from '../../lib/repo'
import { RATING_LABELS, nextLabel, review, type Rating } from '../../lib/srs'

const COLORS: Record<Rating, string> = {
  0: 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100',
  1: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
  2: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  3: 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100',
}

/** 오늘 복습: 앞면 보고 떠올리기 → 답 보기 → 얼마나 잘 기억했는지 고르기 */
export function ReviewSession({ due, subjects, todayKey, onNew }: { due: CardRow[]; subjects: Subject[]; todayKey: string; onNew: () => void }) {
  const [subjectId, setSubjectId] = useState('')
  const [queue, setQueue] = useState<CardRow[]>([])
  const [started, setStarted] = useState(false)
  const [shown, setShown] = useState(false)
  const [done, setDone] = useState(0)

  const filtered = useMemo(() => (subjectId ? due.filter((c) => c.subject_id === Number(subjectId)) : due), [due, subjectId])
  // 복습을 시작하기 전에는 목록이 바뀌면 그대로 따라간다
  useEffect(() => {
    if (!started) setQueue(filtered)
  }, [filtered, started])

  const card = started ? queue[0] : undefined
  const subject = subjects.find((s) => s.id === card?.subject_id)

  const rate = async (r: Rating) => {
    if (!card) return
    const next = review(card, r, todayKey)
    await saveCardReview(card.id, next, r)
    setShown(false)
    setDone((n) => n + 1)
    // "다시"는 이번 복습 끝에 한 번 더
    setQueue((q) => (r === 0 ? [...q.slice(1), { ...card, ...next }] : q.slice(1)))
  }

  useEffect(() => {
    if (!card) return
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      if (!shown && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        setShown(true)
      } else if (shown && ['1', '2', '3', '4'].includes(e.key)) {
        rate((Number(e.key) - 1) as Rating)
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, shown])

  if (!started || !card) {
    const finished = started && !card
    return (
      <Card>
        <div className="flex flex-col items-center py-10 text-center">
          {finished ? (
            <>
              <div className="text-lg font-semibold text-slate-800">오늘 복습 끝!</div>
              <p className="mt-1 text-sm text-slate-500">{done}번 복습했어요. 내일 다시 만나요.</p>
              <Button className="mt-5" variant="secondary" onClick={() => (setStarted(false), setDone(0))}>
                처음으로
              </Button>
            </>
          ) : (
            <>
              <div className="text-4xl font-bold text-indigo-600">{filtered.length}</div>
              <div className="mt-1 text-sm text-slate-500">오늘 복습할 카드</div>
              <div className="mt-5 flex items-center gap-2">
                <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  <option value="">모든 과목</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
                <Button disabled={filtered.length === 0} onClick={() => (setQueue(filtered), setStarted(true), setShown(false), setDone(0))}>
                  복습 시작
                </Button>
              </div>
              {due.length === 0 && (
                <p className="mt-5 text-sm text-slate-400">
                  복습할 카드가 없어요.{' '}
                  <button type="button" className="font-medium text-indigo-600" onClick={onNew}>
                    카드 만들기
                  </button>{' '}
                  또는 튜터 답에서 카드를 뽑아 보세요.
                </p>
              )}
            </>
          )}
        </div>
      </Card>
    )
  }

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          {subject && <Dot color={subject.color} />}
          {subject?.name ?? '과목 없음'}
          {card.lapses > 0 && <span className="ml-2 text-rose-500">틀린 횟수 {card.lapses}</span>}
        </span>
        <span>
          남은 카드 {queue.length} · 복습 {done}
        </span>
      </div>
      <div className="min-h-28 whitespace-pre-wrap rounded-xl bg-slate-50 px-6 py-8 text-center text-lg font-medium text-slate-900">{card.front}</div>
      {shown ? (
        <>
          <div className="markdown mt-4 rounded-xl border border-slate-200 px-6 py-5 text-sm leading-relaxed text-slate-800">
            <Markdown remarkPlugins={[remarkGfm]}>{card.back}</Markdown>
          </div>
          <div className="mt-5 grid grid-cols-4 gap-2">
            {([0, 1, 2, 3] as Rating[]).map((r) => (
              <button key={r} type="button" onClick={() => rate(r)} className={clsx('rounded-xl border py-2.5 text-sm font-medium', COLORS[r])}>
                {RATING_LABELS[r]}
                <span className="block text-[11px] font-normal opacity-70">
                  {nextLabel(card, r, todayKey)} · {r + 1}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-5 flex justify-center">
          <Button className="w-48" onClick={() => setShown(true)}>
            답 보기 (Space)
          </Button>
        </div>
      )}
      {card.source && <p className="mt-4 text-center text-[11px] text-slate-400">출처: {card.source}</p>}
    </Card>
  )
}
