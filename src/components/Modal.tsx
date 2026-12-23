import { useEffect, useState, type ReactNode } from 'react'
import { Button } from './ui'

export function Modal({ title, onClose, children, footer, width = 'max-w-lg' }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`flex max-h-full w-full ${width} flex-col rounded-2xl bg-white shadow-xl`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button type="button" className="rounded-md px-2 text-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600" onClick={onClose} aria-label="닫기">
            ×
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-3.5" role="group" aria-label={label}>
      <span className="mb-1.5 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </div>
  )
}

// ── 확인 창: window.confirm 대신 (데스크톱 웹뷰마다 동작이 달라서 직접 그린다) ──
const EVENT = 'studyon:confirm'
interface Ask {
  message: string
  ok: string
  danger: boolean
  resolve: (v: boolean) => void
}

export function confirmDialog(message: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent<Ask>(EVENT, { detail: { message, ok: opts.ok ?? '확인', danger: opts.danger ?? false, resolve } }))
  })
}

export function ConfirmHost() {
  const [ask, setAsk] = useState<Ask | null>(null)
  useEffect(() => {
    const on = (e: Event) => setAsk((e as CustomEvent<Ask>).detail)
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  if (!ask) return null
  const done = (v: boolean) => {
    ask.resolve(v)
    setAsk(null)
  }
  return (
    <Modal
      title="확인"
      onClose={() => done(false)}
      width="max-w-sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => done(false)}>
            취소
          </Button>
          <Button className={ask.danger ? '!bg-rose-600 hover:!bg-rose-700' : ''} onClick={() => done(true)}>
            {ask.ok}
          </Button>
        </>
      }
    >
      <p className="whitespace-pre-line text-sm text-slate-700">{ask.message}</p>
    </Modal>
  )
}
