// 자세 인식에 필요한 파일을 public/ 에 준비한다. 앱이 오프라인에서 동작하도록 설치 파일에 함께 들어간다.
// - MediaPipe WASM: node_modules 에서 복사
// - 포즈 모델(.task): 처음 한 번만 내려받음 (이미 있으면 건너뜀)
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const wasmSrc = join(root, 'node_modules/@mediapipe/tasks-vision/wasm')
const wasmDst = join(root, 'public/mediapipe/wasm')
const modelDir = join(root, 'public/models')

const MODELS = {
  'pose_landmarker_lite.task':
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  'pose_landmarker_full.task':
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
}

if (existsSync(wasmSrc)) {
  mkdirSync(wasmDst, { recursive: true })
  cpSync(wasmSrc, wasmDst, { recursive: true })
  console.log('[setup] MediaPipe WASM 복사 완료')
} else {
  console.warn('[setup] node_modules 에 @mediapipe/tasks-vision 이 없습니다. npm install 을 먼저 실행하세요.')
}

// PDF 글자 추출용: 한글 CID 폰트 PDF 는 cMap 이 있어야 읽힌다
const pdfjsSrc = join(root, 'node_modules/pdfjs-dist')
if (existsSync(pdfjsSrc)) {
  for (const dir of ['cmaps', 'standard_fonts']) {
    cpSync(join(pdfjsSrc, dir), join(root, 'public/pdfjs', dir), { recursive: true })
  }
  console.log('[setup] PDF 글꼴 정보 복사 완료')
}

mkdirSync(modelDir, { recursive: true })
for (const [name, url] of Object.entries(MODELS)) {
  const dst = join(modelDir, name)
  if (existsSync(dst)) continue
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    writeFileSync(dst, Buffer.from(await res.arrayBuffer()))
    console.log(`[setup] ${name} 내려받기 완료`)
  } catch (e) {
    console.warn(`[setup] ${name} 내려받기 실패 (${e.message}). 인터넷 연결 후 npm run setup 을 다시 실행하세요.`)
    // CI 에서 모델 없이 설치 파일을 만들면 자세 인식이 안 되는 앱이 배포되므로 빌드를 멈춘다
    if (process.env.CI) process.exit(1)
  }
}
