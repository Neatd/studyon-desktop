/** 자료 텍스트를 검색용 조각으로 나눈다 (조각은 쪽을 넘지 않아서 출처 쪽 번호가 정확하다) */

export function normalizeText(s: string): string {
  return s
    .replace(/\u00ad/g, '') // 줄바꿈용 하이픈
    .replace(/[ \t\f\v\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** size 글자 안팎으로 자르되, 가능하면 문장 끝이나 줄바꿈에서 자르고 overlap 만큼 겹친다 */
export function chunkPages(pages: string[], size = 700, overlap = 120): { page: number; text: string }[] {
  const out: { page: number; text: string }[] = []
  pages.forEach((raw, i) => {
    const text = normalizeText(raw)
    if (text.length < 20) return
    let start = 0
    while (start < text.length) {
      let end = Math.min(text.length, start + size)
      if (end < text.length) {
        const window = text.slice(start + Math.floor(size * 0.6), end)
        const m = [...window.matchAll(/[.!?。]\s|다\.\s|\n/g)].pop()
        if (m && m.index !== undefined) end = start + Math.floor(size * 0.6) + m.index + m[0].length
      }
      const piece = text.slice(start, end).trim()
      if (piece.length >= 20) out.push({ page: i + 1, text: piece })
      if (end >= text.length) break
      start = Math.max(end - overlap, start + 1)
    }
  })
  return out
}
