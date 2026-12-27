import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Board } from '../../../../../../src/model/recruit/postingApi.ts'
import InterviewerChips from '../../../../../../src/pages/recruit/invitation/components/InterviewerChips/InterviewerChips.tsx'
import { toInterviewerChips } from '../../../../../../src/pages/recruit/hooks/boardDisplay.ts'

const board: Board = {
  posting: { posting_id: 'P-1', title: '공고', status: '진행', link: null },
  interviewers: ['면접관A'],
  applicants: [],
}
const render = (value: Board) => renderToStaticMarkup(<InterviewerChips chips={toInterviewerChips(value)} />)

describe('InterviewerChips', () => {
  it('초대 정보가 있는 관리자에게만 ✕와 읽기용 이름이 있다', () => {
    const invitations = [{ invitation_id: 1, name: '면접관A', team: '운영', part: '물류' }]

    expect(render({ ...board, invitations })).toContain('aria-label="면접관A 초대 취소"')
    expect(render(board)).toContain('면접관A')
    expect(render(board)).not.toContain('<button')
  })

  it('초대된 사람이 없으면 안내한다', () => {
    expect(render({ ...board, interviewers: [] })).toContain('초대된 면접관이 없습니다')
  })
})
