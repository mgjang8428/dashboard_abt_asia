import type { NewApplicant } from '../../../model/recruit/applicantApi.ts'
import type { ApplicantStage } from '../../../model/recruit/postingApi.ts'
import type { Card, Column, Detail, InterviewerChip, PostingRow } from '../hooks/boardDisplay.ts'
import type { RecruitState } from '../../../store/recruit/recruitStore.ts'
import ApplicantDetail, { type ApplicantEditing } from '../applicant/components/ApplicantDetail/ApplicantDetail.tsx'
import BoardCards from '../applicant/components/BoardCards/BoardCards.tsx'
import InterviewerChips from '../invitation/components/InterviewerChips/InterviewerChips.tsx'
import InviteInterviewer from '../invitation/components/InviteInterviewer/InviteInterviewer.tsx'
import PostingBody from '../posting/components/PostingBody/PostingBody.tsx'
import PostingLink from '../posting/components/PostingLink.tsx'
import RegisterApplicant from '../applicant/components/RegisterApplicant/RegisterApplicant.tsx'

interface Props {
  posting: PostingRow
  /** 지원자를 볼 수 있는 공고가 하나라도 있는지. */
  canViewAny: boolean
  /** 지원자를 등록할 수 있는지. */
  canRegister: boolean
  onAddApplicant: (applicant: NewApplicant) => Promise<void>
  bodyOpen: boolean
  bodyState: RecruitState['bodyState']
  bodyError: string | null
  bodySrcDoc: string | null
  onRetryBody: () => void
  onToggleBody: () => void
  boardState: RecruitState['boardState']
  boardError: string | null
  board: RecruitState['board']
  interviewerChips: InterviewerChip[]
  /** 면접관을 초대할 수 있는지. */
  canInvite: boolean
  columns: Column[]
  closed: Card[]
  /** 이 공고의 지원자 이름. 등록할 때 같은 이름을 확인한다. */
  names: string[]
  selectedId: number | null
  detail: Detail | null
  /** 지원자를 옮길 수 있는지. */
  canMove: boolean
  moveError: string | null
  onMove: (applicantId: number, stage: ApplicantStage) => void
  /** 관리자만 쓴다. */
  editing: ApplicantEditing
  onRetry: () => void
  onToggle: (applicantId: number) => void
}

/** 공고를 펼쳤을 때의 내용. */
function PostingBoard({
  posting,
  canViewAny,
  canRegister,
  onAddApplicant,
  bodyOpen,
  bodyState,
  bodyError,
  bodySrcDoc,
  onRetryBody,
  onToggleBody,
  boardState,
  boardError,
  board,
  interviewerChips,
  canInvite,
  columns,
  closed,
  names,
  selectedId,
  detail,
  canMove,
  moveError,
  onMove,
  editing,
  onRetry,
  onToggle,
}: Props) {
  const body = <PostingBody state={bodyState} error={bodyError} srcDoc={bodySrcDoc} onRetry={onRetryBody} />

  // 볼 수 없는 공고의 링크는 공고 줄에 있다. 일반처럼 볼 수 있는 공고가 없으면 초대 안내를 하지 않는다
  if (!posting.can_view_applicants) {
    return (
      <>
        {canViewAny && <p>초대받은 공고의 지원자만 볼 수 있습니다</p>}
        {body}
      </>
    )
  }

  return (
    <>
      <div className="relative flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onToggleBody}
          aria-expanded={bodyOpen}
          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 aria-expanded:bg-gray-100"
        >
          공고 내용
        </button>
        <PostingLink link={posting.link} />
        {board && (
          <>
            <InterviewerChips chips={interviewerChips} />
            {canInvite && <InviteInterviewer postingId={posting.posting_id} />}
            {canRegister && (
              <RegisterApplicant postingId={posting.posting_id} names={names} onSave={onAddApplicant} />
            )}
          </>
        )}
      </div>

      {bodyOpen && body}

      {boardState === 'loading' && <p className="text-sm text-gray-500">불러오는 중</p>}

      {(boardState === 'error' || boardState === 'forbidden') && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-700">
            {boardError}
          </p>
          {boardState === 'error' && (
            <button type="button" onClick={onRetry}>
              다시 시도
            </button>
          )}
        </div>
      )}

      {board && (
        <>
          {!!board.excluded_count && (
            <p role="alert" className="text-sm text-yellow-800">
              단계를 읽을 수 없는 지원자 {board.excluded_count}명이 있습니다. 시트의 현재_단계를 확인해 주세요
            </p>
          )}
          {board.applicants.length === 0 && <p className="text-sm text-gray-500">아직 지원자가 없습니다</p>}
          {moveError && (
            <p role="alert" className="text-sm text-red-700">
              {moveError}
            </p>
          )}
          <BoardCards
            columns={columns}
            closed={closed}
            selectedId={selectedId}
            canMove={canMove}
            onMove={onMove}
            onToggle={onToggle}
          />
          {detail && (
            <ApplicantDetail
              key={detail.applicant_id}
              detail={detail}
              onMove={canMove ? onMove : undefined}
              editing={canMove ? editing : undefined}
            />
          )}
        </>
      )}
    </>
  )
}

export default PostingBoard
