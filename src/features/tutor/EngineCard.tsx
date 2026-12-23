import { useEffect, useState } from 'react'
import { Button, Card, Select } from '../../components/ui'
import { confirmDialog } from '../../components/Modal'
import { toast } from '../../components/toast'
import clsx from '../../components/clsx'
import {
  MODEL_PRESETS,
  cancelDownload,
  deleteModel,
  downloadModel,
  formatBytes,
  listModels,
  llmInfo,
  pickGguf,
  recommendPreset,
  startEngine,
  stopEngine,
  type LlmInfo,
  type ModelFile,
} from '../../lib/llm'
import { getSetting, setSetting } from '../../lib/repo'

/** 모델 고르기·내려받기·켜고 끄기 */
export function EngineCard({ onChange }: { onChange: (running: boolean) => void }) {
  const [info, setInfo] = useState<LlmInfo | null>(null)
  const [files, setFiles] = useState<ModelFile[]>([])
  const [extra, setExtra] = useState<string[]>([])
  const [selected, setSelected] = useState('')
  const [gpu, setGpu] = useState(true)
  const [ctx, setCtx] = useState(8192)
  const [busy, setBusy] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ id: string; done: number; total: number | null } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = async () => {
    const [i, f, model, g, c, x] = await Promise.all([
      llmInfo(),
      listModels(),
      getSetting('llm.model'),
      getSetting('llm.gpu'),
      getSetting('llm.ctx'),
      getSetting('llm.extraModels'),
    ])
    setInfo(i)
    setFiles(f)
    const extras: string[] = x ? JSON.parse(x) : []
    setExtra(extras)
    setSelected(i.model ?? model ?? f[0]?.path ?? extras[0] ?? '')
    if (g !== null) setGpu(g === '1')
    if (c !== null) setCtx(Number(c))
    onChange(i.running)
  }
  useEffect(() => {
    refresh().catch((e) => setError(String(e)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const all = [...files.map((f) => ({ path: f.path, label: f.file_name })), ...extra.map((p) => ({ path: p, label: `${p.split(/[\\/]/).pop()} (내 파일)` }))]
  const recommended = info ? recommendPreset(info.total_memory_gb) : MODEL_PRESETS[1]

  const download = async (id: string) => {
    const p = MODEL_PRESETS.find((m) => m.id === id)!
    setError(null)
    setProgress({ id, done: 0, total: p.sizeGb * 1e9 })
    try {
      const path = await downloadModel(p, (e) => e.kind === 'progress' && setProgress({ id, done: e.downloaded, total: e.total }))
      await setSetting('llm.model', path)
      toast(`${p.name} 준비 완료`)
      await refresh()
    } catch (e) {
      setError(String(e))
    } finally {
      setProgress(null)
    }
  }

  const start = async () => {
    if (!selected) return
    setBusy('모델을 올리는 중… (처음엔 30초쯤 걸려요)')
    setError(null)
    try {
      await setSetting('llm.model', selected)
      await startEngine(selected, { ctx, gpu })
      toast('튜터를 켰어요')
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(null)
      await refresh()
    }
  }
  const stop = async () => {
    await stopEngine()
    await refresh()
  }

  const addOwn = async () => {
    const path = await pickGguf()
    if (!path) return
    const next = [...new Set([...extra, path])]
    await setSetting('llm.extraModels', JSON.stringify(next))
    await setSetting('llm.model', path)
    await refresh()
  }
  const removeModel = async () => {
    const f = files.find((x) => x.path === selected)
    if (f) {
      if (!(await confirmDialog(`${f.file_name} (${formatBytes(f.size)}) 를 지울까요?`, { ok: '삭제', danger: true }))) return
      await deleteModel(f.file_name)
    } else {
      await setSetting('llm.extraModels', JSON.stringify(extra.filter((p) => p !== selected)))
    }
    await setSetting('llm.model', '')
    await refresh()
  }

  const running = info?.running ?? false
  const noServer = info !== null && !info.server_path

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3">
        <span className={clsx('flex items-center gap-2 text-sm font-medium', running ? 'text-emerald-700' : 'text-slate-500')}>
          <span className={clsx('size-2.5 rounded-full', running ? 'bg-emerald-500' : busy ? 'animate-pulse bg-amber-400' : 'bg-slate-300')} />
          {running ? '튜터 켜짐' : busy ? '켜는 중' : '튜터 꺼짐'}
        </span>
        {all.length > 0 && (
          <Select className="min-w-0 max-w-sm flex-1" value={selected} disabled={running || !!busy} onChange={(e) => setSelected(e.target.value)}>
            {all.map((m) => (
              <option key={m.path} value={m.path}>
                {m.label}
              </option>
            ))}
          </Select>
        )}
        {all.length > 0 && (
          <>
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" className="accent-indigo-600" checked={gpu} disabled={running} onChange={(e) => (setGpu(e.target.checked), setSetting('llm.gpu', e.target.checked ? '1' : '0'))} />
              GPU 사용
            </label>
            <Select className="!py-1.5 text-xs" value={ctx} disabled={running} onChange={(e) => (setCtx(Number(e.target.value)), setSetting('llm.ctx', e.target.value))} title="한 번에 기억하는 글자 양">
              <option value={4096}>문맥 4K</option>
              <option value={8192}>문맥 8K</option>
              <option value={16384}>문맥 16K</option>
            </Select>
            <div className="ml-auto flex gap-2">
              {!running && (
                <Button variant="ghost" onClick={removeModel} disabled={!!busy}>
                  모델 삭제
                </Button>
              )}
              {running ? (
                <Button variant="secondary" onClick={stop}>
                  끄기
                </Button>
              ) : (
                <Button onClick={start} disabled={!selected || !!busy || noServer}>
                  켜기
                </Button>
              )}
            </div>
          </>
        )}
      </div>

      {busy && <p className="mt-3 text-sm text-slate-500">{busy}</p>}
      {error && <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</pre>}
      {noServer && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          LLM 실행 파일(llama-server)이 없어요. 설치 파일로 설치한 앱에는 들어 있어요. 개발 중이라면 <code>brew install llama.cpp</code> 로 설치하세요.
        </p>
      )}

      {(all.length === 0 || progress) && (
        <div className="mt-4">
          <p className="mb-3 text-sm text-slate-600">
            처음 한 번만 모델 파일을 내려받으면, 그다음부터는 인터넷 없이 이 컴퓨터에서 돌아가요.
            {info && ` 이 컴퓨터의 메모리는 ${info.total_memory_gb.toFixed(0)}GB 예요.`}
          </p>
          <div className="grid grid-cols-3 gap-3">
            {MODEL_PRESETS.map((p) => {
              const mine = progress?.id === p.id
              return (
                <div key={p.id} className={clsx('flex flex-col rounded-xl border p-3', p.id === recommended.id ? 'border-indigo-400 bg-indigo-50/40' : 'border-slate-200')}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-800">{p.name}</span>
                    {p.id === recommended.id && <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-medium text-white">추천</span>}
                  </div>
                  <p className="mt-1 flex-1 text-xs text-slate-500">{p.desc}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs text-slate-400">{p.sizeGb}GB</span>
                    {mine ? (
                      <Button variant="ghost" onClick={() => cancelDownload()}>
                        취소
                      </Button>
                    ) : (
                      <Button variant={p.id === recommended.id ? 'primary' : 'secondary'} disabled={!!progress} onClick={() => download(p.id)}>
                        내려받기
                      </Button>
                    )}
                  </div>
                  {mine && progress && (
                    <div className="mt-2">
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full bg-indigo-500" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {formatBytes(progress.done)}
                        {progress.total ? ` / ${formatBytes(progress.total)}` : ''}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <button type="button" className="mt-3 text-xs text-slate-500 underline-offset-2 hover:underline" onClick={addOwn}>
            이미 가진 GGUF 파일 연결하기
          </button>
        </div>
      )}
      {all.length > 0 && !progress && (
        <details className="mt-3 text-xs text-slate-500">
          <summary className="cursor-pointer">다른 모델 받기</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {MODEL_PRESETS.filter((p) => !files.some((f) => f.file_name === p.file)).map((p) => (
              <Button key={p.id} variant="secondary" onClick={() => download(p.id)}>
                {p.name} ({p.sizeGb}GB)
              </Button>
            ))}
            <Button variant="ghost" onClick={addOwn}>
              내 GGUF 파일 연결
            </Button>
          </div>
        </details>
      )}
    </Card>
  )
}
