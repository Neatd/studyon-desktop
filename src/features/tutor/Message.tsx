import { useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import clsx from '../../components/clsx'
import { citedNumbers, type Source } from '../../lib/prompt'

export function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-sm text-white">{text}</div>
    </div>
  )
}

export function AssistantBubble({ text, sources, streaming, onCards, onWrong }: { text: string; sources: Source[]; streaming?: boolean; onCards?: () => void; onWrong?: () => void }) {
  const [open, setOpen] = useState<number | null>(null)
  const cited = citedNumbers(text)
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="markdown max-w-[92%] rounded-2xl rounded-bl-md bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 shadow-sm ring-1 ring-slate-200">
        {text ? <Markdown remarkPlugins={[remarkGfm]}>{text}</Markdown> : <span className="text-slate-400">생각하는 중…</span>}
        {streaming && text && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-slate-400 align-middle" />}
      </div>
      {!streaming && (onCards || onWrong) && (
        <div className="-mt-1 flex gap-1">
          {onCards && (
            <button type="button" className="rounded-md px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-100 hover:text-slate-700" onClick={onCards}>
              카드 만들기
            </button>
          )}
          {onWrong && (
            <button type="button" className="rounded-md px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-100 hover:text-slate-700" onClick={onWrong}>
              오답 노트에 저장
            </button>
          )}
        </div>
      )}
      {sources.length > 0 && (
        <div className="max-w-[92%]">
          <div className="flex flex-wrap gap-1.5">
            {sources.map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setOpen(open === s.n ? null : s.n)}
                className={clsx(
                  'rounded-full border px-2.5 py-1 text-[11px]',
                  cited.includes(s.n) ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-500',
                  open === s.n && 'ring-2 ring-indigo-200',
                )}
                title={cited.includes(s.n) ? '답에서 인용한 자료' : '찾았지만 인용하지 않은 자료'}
              >
                [{s.n}] {s.title} {s.page}쪽
              </button>
            ))}
          </div>
          {open !== null && (
            <blockquote className="mt-2 whitespace-pre-wrap rounded-lg border-l-4 border-indigo-300 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
              {sources.find((s) => s.n === open)?.text}
            </blockquote>
          )}
        </div>
      )}
    </div>
  )
}
