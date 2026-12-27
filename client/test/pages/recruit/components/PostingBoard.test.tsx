import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Applicant, Board, PostingListItem } from '../../../../src/model/recruit/postingApi.ts'
import PostingBoard from '../../../../src/pages/recruit/components/PostingBoard.tsx'
import { toCardColumns, toDetail, toPostingRow } from '../../../../src/pages/recruit/hooks/boardDisplay.ts'

const posting: PostingListItem = {
  posting_id: 'A',
  title: '공고 A',
  status: '진행',
  link: null,
  can_view_applicants: true,
}

const applicant: Applicant = {
  applicant_id: 1,
  name: '지원자A',
  stage: 'DOCUMENT',
  interview_round: 1,
  applied_on: '2026-12-01',
  career_summary: '경력',
  portfolio_link: null,
  memo: '한 줄 메모',
}

const board: Board = { posting, interviewers: [], applicants: [applicant] }

/** canMove는 관리자인지에 따라 정해진다. */
const render = (canMove: boolean) =>
  renderToStaticMarkup(
    <PostingBoard
      posting={toPostingRow(posting)}
      canViewAny
      canRegister={false}
      onAddApplicant={async () => {}}
      bodyOpen={false}
      bodyState="idle"
      bodyError={null}
      bodySrcDoc={null}
      onRetryBody={() => {}}
      onToggleBody={() => {}}
      boardState="ready"
      boardError={null}
      board={board}
      interviewerChips={[]}
      canInvite={false}
      columns={toCardColumns(board.applicants)}
      closed={[]}
      names={['지원자A']}
      selectedId={1}
      detail={toDetail(applicant)}
      canMove={canMove}
      moveError={null}
      onMove={() => {}}
      editing={{
        onSave: async () => {},
        onMemoChange: () => {},
        onMemoCancel: () => {},
        onMemoSave: () => {},
        onDelete: () => {},
      }}
      onRetry={() => {}}
      onToggle={() => {}}
    />,
  )

describe('PostingBoard', () => {
  it('관리자가 아니면 상세 패널에 정보 수정, 메모, 삭제, 단계 칩 버튼이 없다', () => {
    const viewer = render(false)

    expect(viewer).toContain('aria-label="지원자 상세"')
    for (const text of ['정보 수정', '삭제', '메모', 'aria-haspopup="dialog"']) {
      expect(viewer).not.toContain(text)
    }

    const admin = render(true)
    for (const text of ['정보 수정', '삭제', '메모', 'aria-haspopup="dialog"']) {
      expect(admin).toContain(text)
    }
  })
})
