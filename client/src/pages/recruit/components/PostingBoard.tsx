import { useRef } from 'react'
import type { PostingRow } from '../hooks/boardDisplay.ts'
import { useDisclosure } from '../hooks/useDisclosure.ts'
import { usePostingBoard } from '../hooks/usePostingBoard.ts'
import ApplicantDetail from '../applicant/components/ApplicantDetail/ApplicantDetail.tsx'
import BoardCards from '../applicant/components/BoardCards/BoardCards.tsx'
import FindApplicants from '../applicant/components/FindApplicants/FindApplicants.tsx'
import InviteInterviewer from '../invitation/components/InviteInterviewer/InviteInterviewer.tsx'
import PostingBody from '../posting/components/PostingBody/PostingBody.tsx'
import PostingDialog from '../posting/components/PostingDialog/PostingDialog.tsx'
import RegisterApplicant from '../applicant/components/RegisterApplicant/RegisterApplicant.tsx'

/** 공고를 펼쳤을 때의 내용. */
function PostingBoard({ posting }: { posting: PostingRow }) {
  const {
    canViewAny,
    canRegister,
    canInvite,
    bodyOpen,
    openBody,
    boardState,
    boardError,
    hasBoard,
    outdated,
    excludedCount,
    applicantCount,
    interviewerCount,
    moveError,
    retryBoard,
  } = usePostingBoard(posting)
  const finder = useDisclosure()
  const findButtonRef = useRef<HTMLButtonElement>(null)
  const finding = finder.isOpen && hasBoard && canRegister

  function closeFinder() {
    finder.close()
    findButtonRef.current?.focus()
  }

  // 볼 수 없는 공고의 링크는 공고 줄에 있다. 일반처럼 볼 수 있는 공고가 없으면 초대 안내를 하지 않는다
  if (!posting.can_view_applicants) {
    return (
      <>
        {canViewAny && <p>초대받은 공고의 지원자만 볼 수 있습니다</p>}
        <PostingBody />
      </>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={openBody}
          aria-haspopup="dialog"
          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          공고 내용
        </button>
        {hasBoard && canInvite && <InviteInterviewer postingId={posting.posting_id} />}
        {!!interviewerCount && <span className="text-sm text-gray-500">면접관 {interviewerCount}명</span>}
        {hasBoard && canRegister && (
          <div className="ml-auto flex flex-wrap justify-end gap-3">
            <button
              ref={findButtonRef}
              type="button"
              onClick={finder.toggle}
              aria-expanded={finder.isOpen}
              className="border border-blue-600 bg-white text-blue-600 hover:bg-blue-50"
            >
              지난 지원자 찾기
            </button>
            <RegisterApplicant postingId={posting.posting_id} postingTitle={posting.title} />
          </div>
        )}
      </div>

      {bodyOpen && <PostingDialog title={posting.title} link={posting.link} />}

      {boardState === 'loading' && <p className="text-sm text-gray-500">불러오는 중</p>}

      {(boardState === 'error' || boardState === 'forbidden') && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-700">
            {boardError}
          </p>
          {boardState === 'error' && (
            <button type="button" onClick={retryBoard}>
              다시 시도
            </button>
          )}
        </div>
      )}

      {hasBoard && (
        // 넓은 화면에서는 찾기 패널이 보드와 상세의 오른쪽에 온다
        <div className="flex items-start gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {outdated && (
              <p role="alert" className="text-sm text-yellow-800">
                최신 내용을 불러오지 못했어요. 새로고침해 주세요
              </p>
            )}
            {!!excludedCount && (
              <p role="alert" className="text-sm text-yellow-800">
                단계를 읽을 수 없는 지원자 {excludedCount}명이 있습니다. 시트의 현재_단계를 확인해 주세요
              </p>
            )}
            {applicantCount === 0 && <p className="text-sm text-gray-500">아직 지원자가 없습니다</p>}
            {moveError && (
              <p role="alert" className="text-sm text-red-700">
                {moveError}
              </p>
            )}
            <BoardCards />
            <ApplicantDetail />
          </div>
          {finding && <FindApplicants postingId={posting.posting_id} onClose={closeFinder} />}
        </div>
      )}
    </>
  )
}

export default PostingBoard
