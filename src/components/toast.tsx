import { useEffect, useState } from 'react'

const EVENT = 'studyon:toast'

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }))
}

export function Toaster() {
  const [items, setItems] = useState<{ id: number; message: string }[]>([])
  useEffect(() => {
    let id = 0
    const on = (e: Event) => {
      const item = { id: ++id, message: (e as CustomEvent<string>).detail }
      setItems((xs) => [...xs, item])
      window.setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== item.id)), 3200)
    }
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {items.map((t) => (
        <div key={t.id} className="rounded-full bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
          {t.message}
        </div>
      ))}
    </div>
  )
}
