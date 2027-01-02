import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import PersonRow from '../../../../../../../src/pages/recruit/applicant/components/FindApplicants/components/PersonRow.tsx'

const person = {
  applicant_id: 1,
  name: '지원자A',
  summary: '공고 A · 불합격',
  skills: [{ name: '포토샵', picked: true }],
  added: false,
  confirming: false,
  error: null as string | null,
}

function render(changes: Partial<typeof person> = {}, busy = false) {
  return renderToStaticMarkup(
    <PersonRow person={{ ...person, ...changes }} busy={busy} onAsk={() => {}} onDismiss={() => {}} onAdd={() => {}} />,
  )
}

describe('PersonRow', () => {
  it('묻기 전에는 "이 공고에 추가"만 있다', () => {
    const html = render()

    expect(html).toContain('이 공고에 추가</button>')
    expect(html).not.toContain('추가할까요?')
  })

  it('묻는 중이면 "이 공고에 추가" 대신 이름과 "아니요", "추가"가 있다', () => {
    const html = render({ confirming: true })

    expect(html).toContain('지원자A 님을 추가할까요?')
    expect(html).toContain('아니요</button>')
    expect(html).toContain('>추가</button>')
    expect(html).not.toContain('이 공고에 추가')
  })

  it('추가한 사람은 묻던 중이어도 "추가됨"만 있고 버튼이 없다', () => {
    const html = render({ added: true, confirming: true })

    expect(html).toContain('추가됨')
    expect(html).not.toContain('<button')
  })

  it('추가하지 못한 이유를 보여준다', () => {
    expect(render({ error: '이미 이 공고에 있는 지원자입니다' })).toMatch(/role="alert"[^>]*>이미 이 공고에 있는 지원자입니다</)
  })
})
