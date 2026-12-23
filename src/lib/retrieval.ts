/**
 * 내 자료에서 질문과 관련된 조각 찾기 (BM25).
 * 한국어는 띄어쓰기·조사가 제각각이라 글자 두 개씩 묶은 바이그램으로, 영문·숫자는 단어로 센다.
 * 임베딩 모델 없이 오프라인에서 바로 동작하고, 용어 그대로 찾는 시험 공부에 잘 맞는다.
 */

export function tokenize(text: string): string[] {
  const out: string[] = []
  const lower = text.toLowerCase()
  for (const m of lower.matchAll(/[가-힣]+|[a-z][a-z0-9+#_-]*|\d+/g)) {
    const w = m[0]
    if (/^[가-힣]/.test(w)) {
      if (w.length === 1) out.push(w)
      for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2))
    } else if (w.length >= 2 || /\d/.test(w)) {
      out.push(w)
    }
  }
  return out
}

export interface Indexed {
  id: number
  documentId: number
  page: number
  text: string
}

export interface SearchIndex {
  docs: { item: Indexed; tf: Map<string, number>; len: number }[]
  df: Map<string, number>
  avgLen: number
}

export function buildIndex(items: Indexed[]): SearchIndex {
  const df = new Map<string, number>()
  const docs = items.map((item) => {
    const tf = new Map<string, number>()
    const toks = tokenize(item.text)
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1)
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1)
    return { item, tf, len: toks.length }
  })
  const avgLen = docs.reduce((a, d) => a + d.len, 0) / Math.max(1, docs.length)
  return { docs, df, avgLen }
}

export interface Hit {
  item: Indexed
  score: number
}

export function search(index: SearchIndex, query: string, k = 5, documentIds?: number[]): Hit[] {
  const q = [...new Set(tokenize(query))]
  if (q.length === 0 || index.docs.length === 0) return []
  const N = index.docs.length
  const k1 = 1.2
  const b = 0.75
  const hits: Hit[] = []
  for (const d of index.docs) {
    if (documentIds && !documentIds.includes(d.item.documentId)) continue
    let score = 0
    for (const t of q) {
      const f = d.tf.get(t)
      if (!f) continue
      const n = index.df.get(t) ?? 0
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5))
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / index.avgLen)))
    }
    if (score > 0) hits.push({ item: d.item, score })
  }
  hits.sort((a, b2) => b2.score - a.score)
  // 같은 쪽에서 거의 같은 조각이 겹쳐 나오면 하나만
  const picked: Hit[] = []
  for (const h of hits) {
    if (picked.some((p) => p.item.documentId === h.item.documentId && p.item.page === h.item.page && overlapRatio(p.item.text, h.item.text) > 0.5)) continue
    picked.push(h)
    if (picked.length >= k) break
  }
  return picked
}

function overlapRatio(a: string, b: string): number {
  const sa = new Set(tokenize(a))
  const sb = tokenize(b)
  if (sb.length === 0) return 0
  return sb.filter((t) => sa.has(t)).length / sb.length
}
