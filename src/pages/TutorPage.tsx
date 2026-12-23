import { useEffect, useRef, useState } from 'react'
import { Button, Card } from '../components/ui'
import { PageHeader } from '../components/PageHeader'
import { confirmDialog } from '../components/Modal'
import clsx from '../components/clsx'
import { DocsPanel } from '../features/tutor/DocsPanel'
import { EngineCard } from '../features/tutor/EngineCard'
import { AssistantBubble, UserBubble } from '../features/tutor/Message'
import { useData } from '../lib/hooks'
import { cancelChat, chat } from '../lib/llm'
import { QUICK_PROMPTS, buildMessages, stripThinking, threadTitle, type Source } from '../lib/prompt'
import {
  addMessage,
  createThread,
  deleteThread,
  listAllChunks,
  listDocuments,
  listMessages,
  listThreads,
  type MessageRow,
} from '../lib/repo'
import { buildIndex, search, type SearchIndex } from '../lib/retrieval'
import { listSubjects } from '../lib/repo'
import { ASK_TUTOR } from '../lib/tutorBus'
import { CardCandidates } from '../features/review/CardCandidates'
import { WrongNoteEditor } from '../features/review/WrongNoteEditor'

export function TutorPage() {
  const [running, setRunning] = useState(false)
  const docs = useData(listDocuments, [], [])
  const threads = useData(listThreads, [], [])
  const [threadId, setThreadId] = useState<number | null>(null)
  const messages = useData<MessageRow[]>(() => (threadId ? listMessages(threadId) : Promise.resolve([])), [threadId], [])
  const [scope, setScope] = useState<number[] | null>(null)
  const [useDocs, setUseDocs] = useState(true)
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState<{ question: string; text: string; sources: Source[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const index = useRef<{ key: string; index: SearchIndex } | null>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const subjects = useData(() => listSubjects(), [], [])
  const [cardsFrom, setCardsFrom] = useState<{ text: string; source: string } | null>(null)
  const [wrongFrom, setWrongFrom] = useState<{ question: string; answer: string } | null>(null)

  // 오답 노트 등에서 넘어온 질문
  useEffect(() => {
    const on = (e: Event) => {
      setThreadId(null)
      setInput((e as CustomEvent<string>).detail)
    }
    window.addEventListener(ASK_TUTOR, on)
    return () => window.removeEventListener(ASK_TUTOR, on)
  }, [])

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, streaming?.text])

  // 자료가 바뀌었을 때만 검색 색인을 다시 만든다
  const getIndex = async () => {
    const key = docs.map((d) => d.id).join(',')
    if (index.current?.key !== key) {
      const chunks = await listAllChunks()
      index.current = { key, index: buildIndex(chunks.map((c) => ({ id: c.id, documentId: c.document_id, page: c.page, text: c.text }))) }
    }
    return index.current.index
  }

  const send = async () => {
    const q = input.trim()
    if (!q || streaming || !running) return
    setError(null)
    const tid = threadId ?? (await createThread(threadTitle(q)))
    setThreadId(tid)
    let sources: Source[] = []
    if (useDocs && docs.length > 0) {
      const hits = search(await getIndex(), q, 5, scope ?? undefined)
      sources = hits.map((h, i) => ({ n: i + 1, title: docs.find((d) => d.id === h.item.documentId)?.title ?? '자료', page: h.item.page, text: h.item.text }))
    }
    const history = (threadId === tid ? messages : []).map((m) => ({ role: m.role, content: m.content }))
    setInput('')
    setStreaming({ question: q, text: '', sources })
    let full = ''
    try {
      full = await chat(buildMessages(history, q, sources), { temperature: 0.4, maxTokens: 1500 }, (t) => {
        full += t
        setStreaming((s) => s && { ...s, text: stripThinking(full) })
      })
      await addMessage(tid, 'user', q)
      await addMessage(tid, 'assistant', stripThinking(full).trim() || '(답이 비어 있어요)', JSON.stringify(sources))
    } catch (e) {
      setError(String(e))
      setInput(q)
    } finally {
      setStreaming(null)
    }
  }

  const newThread = () => {
    if (streaming) return
    setThreadId(null)
    setError(null)
  }

  return (
    <>
      <PageHeader title="튜터" desc="내 컴퓨터에서 돌아가는 로컬 LLM 이 내 자료를 근거로 답해요. 대화와 자료는 밖으로 나가지 않아요." />
      <EngineCard onChange={setRunning} />

      <div className="mt-4 grid grid-cols-[200px_minmax(0,1fr)_260px] gap-4">
        <Card className="!p-3">
          <Button className="mb-3 w-full" variant="secondary" onClick={newThread}>
            + 새 대화
          </Button>
          <ul className="flex max-h-[520px] flex-col gap-0.5 overflow-y-auto">
            {threads.map((t) => (
              <li key={t.id} className="group flex items-center">
                <button
                  type="button"
                  onClick={() => !streaming && setThreadId(t.id)}
                  className={clsx('min-w-0 flex-1 truncate rounded-lg px-2.5 py-2 text-left text-sm', t.id === threadId ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100')}
                  title={t.title}
                >
                  {t.title}
                </button>
                <button
                  type="button"
                  className="px-1 text-xs text-slate-300 opacity-0 hover:text-rose-600 group-hover:opacity-100"
                  onClick={async () => {
                    if (await confirmDialog(`"${t.title}" 대화를 지울까요?`, { ok: '삭제', danger: true })) {
                      await deleteThread(t.id)
                      if (threadId === t.id) setThreadId(null)
                    }
                  }}
                  aria-label="대화 삭제"
                >
                  ×
                </button>
              </li>
            ))}
            {threads.length === 0 && <li className="px-2 py-3 text-xs text-slate-400">아직 대화가 없어요.</li>}
          </ul>
        </Card>

        <Card className="flex flex-col !p-0">
          <div className="h-[460px] overflow-y-auto bg-slate-50/60 px-5 py-4">
            {messages.length === 0 && !streaming ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-sm text-slate-400">
                <p className="mb-1 text-base font-medium text-slate-600">무엇이든 물어보세요</p>
                <p>예: "교착상태 발생 조건 네 가지를 예시와 함께 설명해 줘"</p>
                <p>예: "정규화 1NF~BCNF 비교표 만들어 줘"</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {messages.map((m, i) =>
                  m.role === 'user' ? (
                    <UserBubble key={m.id} text={m.content} />
                  ) : (
                    <AssistantBubble
                      key={m.id}
                      text={m.content}
                      sources={safeSources(m.sources)}
                      onCards={() => setCardsFrom({ text: m.content, source: `튜터: ${threads.find((t) => t.id === m.thread_id)?.title ?? ''}` })}
                      onWrong={() => setWrongFrom({ question: messages[i - 1]?.role === 'user' ? messages[i - 1].content : '', answer: m.content })}
                    />
                  ),
                )}
                {streaming && (
                  <>
                    <UserBubble text={streaming.question} />
                    <AssistantBubble text={streaming.text} sources={streaming.sources} streaming />
                  </>
                )}
              </div>
            )}
            <div ref={bottom} />
          </div>

          <div className="border-t border-slate-200 p-3">
            {error && <pre className="mb-2 whitespace-pre-wrap rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</pre>}
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((p) => (
                <button key={p.label} type="button" className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50" onClick={() => setInput(p.text)}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <textarea
                className="min-h-11 flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
                rows={Math.min(6, Math.max(1, input.split('\n').length))}
                placeholder={running ? '질문을 입력하세요 (Enter 보내기, Shift+Enter 줄바꿈)' : '위에서 튜터를 먼저 켜 주세요'}
                value={input}
                disabled={!running}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    send()
                  }
                }}
              />
              {streaming ? (
                <Button variant="secondary" onClick={() => cancelChat()}>
                  멈추기
                </Button>
              ) : (
                <Button onClick={send} disabled={!running || !input.trim()}>
                  보내기
                </Button>
              )}
            </div>
            <label className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <input type="checkbox" className="accent-indigo-600" checked={useDocs} onChange={(e) => setUseDocs(e.target.checked)} disabled={docs.length === 0} />
              내 자료에서 근거 찾기 {docs.length === 0 && '(자료를 추가하면 켤 수 있어요)'}
            </label>
          </div>
        </Card>

        <DocsPanel docs={docs} scope={scope} setScope={setScope} />
      </div>

      {cardsFrom && <CardCandidates text={cardsFrom.text} source={cardsFrom.source} subjects={subjects} llmRunning={running} onClose={() => setCardsFrom(null)} />}
      {wrongFrom && (
        <WrongNoteEditor
          initial={{ question: wrongFrom.question, explanation: wrongFrom.answer, source: '튜터' }}
          subjects={subjects}
          onClose={() => setWrongFrom(null)}
        />
      )}
    </>
  )
}

function safeSources(raw: string): Source[] {
  try {
    return JSON.parse(raw) as Source[]
  } catch {
    return []
  }
}
