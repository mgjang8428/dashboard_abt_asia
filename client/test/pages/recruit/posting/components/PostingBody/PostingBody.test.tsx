import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import PostingBody from '../../../../../../src/pages/recruit/posting/components/PostingBody/PostingBody.tsx'

// 서버 렌더링은 store의 처음 값만 읽으므로 store를 가짜로 바꾼다
const recruit = vi.hoisted(() => ({ state: {} as object }))
vi.mock('../../../../../../src/store/recruit/recruitStore.ts', () => ({
  useRecruitStore: (selector: (state: object) => unknown) => selector(recruit.state),
}))

const render = (bodyHtml: string) => {
  recruit.state = { bodyState: 'ready', bodyError: null, bodyHtml }
  return renderToStaticMarkup(<PostingBody />)
}

describe('PostingBody', () => {
  it.each(['', ' \n '])('본문이 비어 있으면 안내 글만 보여준다', (bodyHtml) => {
    const html = render(bodyHtml)

    expect(html).toContain('아직 공고 내용이 없어요')
    expect(html).not.toContain('<iframe')
    // 줄 안의 본문에는 버튼이 없다
    expect(html).not.toContain('<button')
  })

  it('본문이 있으면 iframe에 담아 보여준다', () => {
    const html = render('<p>본문A</p>')

    expect(html).toContain('<iframe')
    expect(html).toContain('본문A')
    expect(html).not.toContain('아직 공고 내용이 없어요')
  })
})
