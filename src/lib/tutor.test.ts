import { describe, expect, it } from 'vitest'
import { chunkPages, normalizeText } from './chunk'
import { buildIndex, search, tokenize } from './retrieval'
import { buildMessages, citedNumbers, stripThinking, threadTitle } from './prompt'

describe('chunk', () => {
  it('공백 정리', () => {
    expect(normalizeText('  가  나\t다 \n\n\n\n라 ')).toBe('가 나 다\n\n라')
  })
  it('쪽을 넘지 않고, 긴 쪽은 겹치게 나눈다', () => {
    const long = Array.from({ length: 40 }, (_, i) => `교착상태 조건 ${i}번째 문장입니다.`).join(' ')
    const chunks = chunkPages(['짧음', long, '세 번째 쪽에는 페이지 교체 알고리즘 설명이 있습니다.'], 200, 40)
    expect(chunks.every((c) => c.text.length <= 200)).toBe(true)
    expect(chunks.filter((c) => c.page === 2).length).toBeGreaterThan(3)
    expect(chunks.some((c) => c.page === 1)).toBe(false) // 20자 미만은 버림
    expect(chunks.at(-1)!.page).toBe(3)
    expect(chunks[0].text.endsWith('.')).toBe(true) // 문장 끝에서 자름
  })
})

describe('retrieval', () => {
  it('한국어 바이그램과 영문 단어', () => {
    expect(tokenize('교착상태 Deadlock은')).toEqual(['교착', '착상', '상태', 'deadlock', '은'])
  })
  it('관련 조각을 먼저 찾고, 범위를 자료로 좁힐 수 있다', () => {
    const idx = buildIndex([
      { id: 1, documentId: 1, page: 3, text: '교착상태가 발생하려면 상호 배제, 점유 대기, 비선점, 순환 대기 네 조건이 모두 성립해야 한다.' },
      { id: 2, documentId: 1, page: 7, text: '페이지 교체 알고리즘에는 FIFO, LRU, OPT 가 있다. LRU 는 가장 오래 쓰지 않은 페이지를 교체한다.' },
      { id: 3, documentId: 2, page: 1, text: '정규화는 이상 현상을 없애기 위해 릴레이션을 분해하는 과정이다.' },
    ])
    expect(search(idx, '교착 상태의 발생 조건은?')[0].item.id).toBe(1)
    expect(search(idx, 'LRU 교체 방식')[0].item.id).toBe(2)
    expect(search(idx, '교착상태', 5, [2])).toEqual([])
    expect(search(idx, '!!!')).toEqual([])
  })
})

describe('prompt', () => {
  it('자료는 마지막 질문에 번호와 쪽을 붙여 넣는다', () => {
    const msgs = buildMessages(
      [
        { role: 'user', content: '이전 질문' },
        { role: 'assistant', content: '이전 답' },
      ],
      'LRU 란?',
      [{ n: 1, title: '운영체제', page: 7, text: 'LRU 는 ...' }],
    )
    expect(msgs[0].role).toBe('system')
    expect(msgs[0].content).toContain('[1]')
    expect(msgs).toHaveLength(4)
    expect(msgs[3].content).toContain('[1] 운영체제 7쪽')
    expect(msgs[3].content).toContain('[질문]\nLRU 란?')
  })
  it('자료 없이 물으면 질문만', () => {
    const msgs = buildMessages([], '안녕', [])
    expect(msgs[1].content).toBe('안녕')
    expect(msgs[0].content).not.toContain('자료 번호')
  })
  it('생각 블록 지우기, 인용 번호, 제목', () => {
    expect(stripThinking('<think>음…</think>\n\n답이에요')).toBe('답이에요')
    expect(stripThinking('<think>아직 생각 중')).toBe('')
    expect(citedNumbers('A [2] B [1] C [2]')).toEqual([1, 2])
    expect(threadTitle('  운영체제   교착상태 조건 네 가지를 설명해 주세요 그리고 예시도  ')).toBe('운영체제 교착상태 조건 네 가지를 설명해 주세요 그…')
  })
})
