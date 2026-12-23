/** Rust 쪽 로컬 LLM 명령 호출. 브라우저 미리보기에서는 흉내만 낸다 */
import { isTauri } from './sqlite'

export interface LlmInfo {
  server_path: string | null
  models_dir: string
  total_memory_gb: number
  running: boolean
  port: number | null
  model: string | null
}
export interface ModelFile {
  file_name: string
  path: string
  size: number
}
export type DownloadEvent = { kind: 'progress'; downloaded: number; total: number | null } | { kind: 'done'; path: string }

export interface ModelPreset {
  id: string
  name: string
  file: string
  url: string
  sizeGb: number
  minRamGb: number
  desc: string
}

const hf = (repo: string, file: string) => `https://huggingface.co/${repo}/resolve/main/${file}?download=true`

/** 4비트(Q4_K_M) 양자화 GGUF. 모두 Apache 2.0 라이선스인 Qwen3 계열 */
export const MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'light',
    name: '가벼움 · Qwen3 1.7B',
    file: 'Qwen_Qwen3-1.7B-Q4_K_M.gguf',
    url: hf('bartowski/Qwen_Qwen3-1.7B-GGUF', 'Qwen_Qwen3-1.7B-Q4_K_M.gguf'),
    sizeGb: 1.28,
    minRamGb: 0,
    desc: 'RAM 8GB 노트북용. 빠르지만 설명이 짧고 가끔 틀려요.',
  },
  {
    id: 'default',
    name: '기본 · Qwen3 4B Instruct',
    file: 'Qwen_Qwen3-4B-Instruct-2507-Q4_K_M.gguf',
    url: hf('bartowski/Qwen_Qwen3-4B-Instruct-2507-GGUF', 'Qwen_Qwen3-4B-Instruct-2507-Q4_K_M.gguf'),
    sizeGb: 2.5,
    minRamGb: 12,
    desc: 'RAM 16GB, M 시리즈 맥에 추천. 속도와 품질의 균형.',
  },
  {
    id: 'large',
    name: '고성능 · Qwen3 8B',
    file: 'Qwen_Qwen3-8B-Q4_K_M.gguf',
    url: hf('bartowski/Qwen_Qwen3-8B-GGUF', 'Qwen_Qwen3-8B-Q4_K_M.gguf'),
    sizeGb: 5.03,
    minRamGb: 20,
    desc: 'RAM 24GB 이상 또는 GPU 가 있는 PC. 가장 정확하지만 느려요.',
  },
]

export function recommendPreset(totalGb: number): ModelPreset {
  return [...MODEL_PRESETS].reverse().find((p) => totalGb >= p.minRamGb) ?? MODEL_PRESETS[0]
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<T>(cmd, args)
}

// ── 브라우저 미리보기용 가짜 엔진 (화면 확인용) ─────────
const mock = { running: false, model: null as string | null, files: [] as ModelFile[] }

export async function llmInfo(): Promise<LlmInfo> {
  if (!isTauri) return { server_path: '(미리보기)', models_dir: '(미리보기)', total_memory_gb: 16, running: mock.running, port: mock.running ? 1 : null, model: mock.model }
  return call('llm_info')
}
export async function listModels(): Promise<ModelFile[]> {
  if (!isTauri) return mock.files
  return call('llm_list_models')
}
export async function deleteModel(fileName: string): Promise<void> {
  if (!isTauri) {
    mock.files = mock.files.filter((f) => f.file_name !== fileName)
    return
  }
  return call('llm_delete_model', { fileName })
}
export async function downloadModel(p: ModelPreset, onEvent: (e: DownloadEvent) => void): Promise<string> {
  if (!isTauri) {
    const total = p.sizeGb * 1e9
    for (let i = 1; i <= 10; i++) {
      await new Promise((r) => setTimeout(r, 80))
      onEvent({ kind: 'progress', downloaded: (total * i) / 10, total })
    }
    const path = `/preview/${p.file}`
    mock.files.push({ file_name: p.file, path, size: total })
    return path
  }
  const { Channel } = await import('@tauri-apps/api/core')
  const channel = new Channel<DownloadEvent>()
  channel.onmessage = onEvent
  return call('llm_download', { url: p.url, fileName: p.file, onEvent: channel })
}
export async function cancelDownload(): Promise<void> {
  if (isTauri) await call('llm_cancel_download')
}
export async function startEngine(modelPath: string, opts: { ctx: number; gpu: boolean }): Promise<number> {
  if (!isTauri) {
    await new Promise((r) => setTimeout(r, 300))
    mock.running = true
    mock.model = modelPath
    return 1
  }
  return call('llm_start', { modelPath, ctx: opts.ctx, gpu: opts.gpu })
}
export async function stopEngine(): Promise<void> {
  if (!isTauri) {
    mock.running = false
    mock.model = null
    return
  }
  return call('llm_stop')
}
export async function chat(
  messages: { role: string; content: string }[],
  opts: { temperature: number; maxTokens: number },
  onToken: (t: string) => void,
): Promise<string> {
  if (!isTauri) {
    const last = messages.at(-1)?.content ?? ''
    if (last.includes('플래시카드')) {
      const json = '[{"front":"(미리보기) 교착상태 4조건은?","back":"상호 배제, 점유와 대기, 비선점, 순환 대기"},{"front":"(미리보기) LRU 란?","back":"가장 오랫동안 쓰지 않은 페이지를 교체"}]'
      onToken(json)
      return json
    }
    const cited = last.includes('[1]') ? ' [1]' : ''
    const text = `(미리보기 응답) 데스크톱 앱에서는 여기에 로컬 LLM 의 답이 나와요. 질문과 관련된 자료를 찾아 근거로 붙였어요${cited}.`
    for (const ch of text) {
      await new Promise((r) => setTimeout(r, 8))
      onToken(ch)
    }
    return text
  }
  const { Channel } = await import('@tauri-apps/api/core')
  const channel = new Channel<string>()
  channel.onmessage = onToken
  return call('llm_chat', { messages, temperature: opts.temperature, maxTokens: opts.maxTokens, onToken: channel })
}
export async function cancelChat(): Promise<void> {
  if (isTauri) await call('llm_cancel_chat')
}

/** 이미 가진 GGUF 파일 고르기 */
export async function pickGguf(): Promise<string | null> {
  if (!isTauri) return null
  const { open } = await import('@tauri-apps/plugin-dialog')
  const r = await open({ multiple: false, filters: [{ name: 'GGUF 모델', extensions: ['gguf'] }] })
  return typeof r === 'string' ? r : null
}

export function formatBytes(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}GB`
  if (n >= 1e6) return `${(n / 1e6).toFixed(0)}MB`
  return `${Math.round(n / 1e3)}KB`
}
