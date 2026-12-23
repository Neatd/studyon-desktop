/** 내 자료(PDF, 텍스트) 읽어서 조각으로 저장 */
import { chunkPages } from './chunk'
import { addDocument } from './repo'

async function pdfPages(data: ArrayBuffer, onPage: (done: number, total: number) => void): Promise<string[]> {
  // legacy 빌드: 오래된 macOS 웹뷰(WKWebView)에서도 돌아가게
  const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as typeof import('pdfjs-dist')
  const { default: workerUrl } = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    // 한글 PDF 를 읽는 데 필요한 파일 (scripts/setup-assets.mjs 가 public/pdfjs 에 준비)
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
  })
  const doc = await task.promise
  const pages: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    let text = ''
    for (const item of content.items) {
      if (!('str' in item)) continue
      text += item.str
      text += item.hasEOL ? '\n' : ' '
    }
    pages.push(text)
    onPage(i, doc.numPages)
  }
  await task.destroy()
  return pages
}

export interface IngestResult {
  id: number
  pages: number
  chunks: number
  chars: number
}

export async function ingestFile(file: File, subjectId: number | null, onProgress: (msg: string) => void): Promise<IngestResult> {
  const name = file.name
  const lower = name.toLowerCase()
  let pages: string[]
  let kind: string
  if (lower.endsWith('.pdf')) {
    kind = 'pdf'
    pages = await pdfPages(await file.arrayBuffer(), (d, t) => onProgress(`${d}/${t}쪽 읽는 중`))
  } else if (/\.(txt|md|markdown)$/.test(lower)) {
    kind = 'text'
    // 텍스트는 3000자를 한 "쪽"으로 친다
    const text = await file.text()
    pages = []
    for (let i = 0; i < text.length; i += 3000) pages.push(text.slice(i, i + 3000))
  } else {
    throw new Error('PDF, TXT, MD 파일만 넣을 수 있어요')
  }
  const chunks = chunkPages(pages)
  const chars = chunks.reduce((a, c) => a + c.text.length, 0)
  if (chunks.length === 0) {
    throw new Error('글자를 찾지 못했어요. 스캔한 이미지 PDF 는 아직 읽을 수 없어요')
  }
  onProgress('저장 중')
  const title = name.replace(/\.(pdf|txt|md|markdown)$/i, '')
  const id = await addDocument({ title, file_name: name, kind, subject_id: subjectId, pages: pages.length, chars }, chunks)
  return { id, pages: pages.length, chunks: chunks.length, chars }
}
