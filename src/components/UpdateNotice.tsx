import { useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import { Button } from './ui'
import { formatBytes } from '../lib/llm'
import { getSetting } from '../lib/repo'
import { checkForUpdate, type UpdateInfo } from '../lib/updater'

export const CHECK_UPDATE = 'studyon:check-update'

/** 앱을 켜고 잠시 뒤 새 버전을 확인해서, 있으면 오른쪽 아래에 알려 준다 */
export function UpdateNotice() {
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const run = async (manual: boolean) => {
      try {
        if (!manual && (await getSetting('update.auto')) === '0') return
        const u = await checkForUpdate()
        setUpdate(u)
        setHidden(false)
        if (manual && !u) window.dispatchEvent(new CustomEvent('studyon:update-result', { detail: '최신 버전이에요' }))
      } catch (e) {
        if (manual) window.dispatchEvent(new CustomEvent('studyon:update-result', { detail: `확인하지 못했어요: ${e}` }))
      }
    }
    const t = window.setTimeout(() => run(false), 5000)
    const onManual = () => run(true)
    window.addEventListener(CHECK_UPDATE, onManual)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener(CHECK_UPDATE, onManual)
    }
  }, [])

  if (!update || hidden) return null

  const install = async () => {
    setError(null)
    setProgress({ done: 0, total: 0 })
    try {
      await update.install((done, total) => setProgress({ done, total }))
    } catch (e) {
      setError(String(e))
      setProgress(null)
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-30 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
      <div className="text-sm font-semibold text-slate-900">새 버전 {update.version} 이 나왔어요</div>
      <div className="text-xs text-slate-500">지금 버전 {update.currentVersion}</div>
      {update.notes && (
        <div className="markdown mt-2 max-h-32 overflow-y-auto rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <Markdown>{update.notes}</Markdown>
        </div>
      )}
      {progress ? (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full bg-indigo-500" style={{ width: progress.total ? `${(progress.done / progress.total) * 100}%` : '15%' }} />
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {progress.total ? `${formatBytes(progress.done)} / ${formatBytes(progress.total)}` : '준비 중…'} · 끝나면 앱이 다시 열려요
          </div>
        </div>
      ) : (
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setHidden(true)}>
            나중에
          </Button>
          <Button onClick={install}>지금 업데이트</Button>
        </div>
      )}
      {error && <p className="mt-2 rounded-lg bg-rose-50 px-2 py-1.5 text-xs text-rose-700">{error}</p>}
      <p className="mt-2 text-[11px] text-slate-400">업데이트 전에 데이터를 자동으로 백업해요.</p>
    </div>
  )
}
