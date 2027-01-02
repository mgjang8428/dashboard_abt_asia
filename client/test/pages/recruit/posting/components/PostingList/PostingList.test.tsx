import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { PostingListItem } from '../../../../../../src/model/recruit/postingApi.ts'
import PostingList from '../../../../../../src/pages/recruit/posting/components/PostingList/PostingList.tsx'
import { toPostingRow } from '../../../../../../src/pages/recruit/hooks/boardDisplay.ts'

const posting: PostingListItem = {
  posting_id: 'A',
  title: '공고 A',
  status: '진행',
  link: 'https://example.com/a',
  job: '',
  can_view_applicants: true,
  stage_counts: { DOCUMENT: 2, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 1, ONBOARDING: 1 },
  overdue_count: 2,
}
const hidden: PostingListItem = { posting_id: 'B', title: '공고 B', status: '마감', link: null, job: '', can_view_applicants: false }

const render = (postings: PostingListItem[], expandedId: string | null = null) =>
  renderToStaticMarkup(
    <PostingList postings={postings.map(toPostingRow)} expandedId={expandedId} onToggle={() => {}}>
      펼친 내용
    </PostingList>,
  )
const text = (html: string) => html.replace(/<[^>]+>/g, '')

describe('PostingList', () => {
  it('줄에 단계별 인원 수와 주황 개수를 보여준다', () => {
    expect(text(render([posting]))).toContain('서류 2면접요청 0면접완료 1입사 1오래 멈춤 2')
  })

  it('인원 수가 없는 공고에는 문구가 없고, 주황이 0이면 "오래 멈춤"이 없다', () => {
    expect(text(render([posting, hidden]).split('<li')[2])).not.toContain('서류')
    expect(render([{ ...posting, overdue_count: 0 }])).not.toContain('오래 멈춤')
  })

  it('펼친 줄만 aria-expanded가 true이고 내용이 있으며, aria-controls가 그 영역을 가리킨다', () => {
    const html = render([posting, hidden], 'B')

    expect(html.match(/aria-expanded="(true|false)"/g)).toEqual(['aria-expanded="false"', 'aria-expanded="true"'])
    expect(html.match(/펼친 내용/g)).toHaveLength(1)
    for (const [, id] of html.matchAll(/aria-controls="([^"]+)"/g)) {
      expect(html).toContain(`id="${id}"`)
    }
  })

  it('볼 수 있는 공고가 하나도 없어도 펼칠 수 있고, 처음에는 모두 접혀 있으며 링크와 공유를 보여준다', () => {
    const html = render([{ ...hidden, link: 'https://example.com/b' }])

    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('펼친 내용')
    expect(html).toContain('href="https://example.com/b"')
    expect(text(html)).toContain('공유')
    expect(text(html)).not.toContain('서류')
  })

  it('지원자를 볼 수 없는 공고의 줄에만 "공고 보기"가 있다', () => {
    const link = 'https://example.com/b'

    expect(text(render([{ ...hidden, link }]))).toContain('공고 보기')
    expect(text(render([posting]))).not.toContain('공고 보기')
  })

  it('모든 줄에 공유 버튼이 있고, 펼치는 버튼 안에 다른 버튼이나 링크가 없다', () => {
    const html = render([posting, { ...hidden, link: 'https://example.com/b' }])

    expect(html.match(/>공유<\/button>/g)).toHaveLength(2)
    for (const [button] of html.matchAll(/<button.*?<\/button>/g)) {
      expect(button.slice(1)).not.toMatch(/<button|<a /)
    }
  })

  it.each([null, 'javascript:alert(1)'])('링크가 %s이면 공유 버튼을 막고 안내한다', (link) => {
    const html = render([{ ...hidden, link }])

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>공유<\/button>/)
    expect(text(html)).toContain('공고 링크가 없습니다')
  })
})
