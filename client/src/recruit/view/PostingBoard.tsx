import type { BoardColumn } from '../model/board.ts'
import type { Applicant, PostingListItem } from '../model/postingApi.ts'
import type { RecruitState } from '../viewmodel/recruitStore.ts'
import ApplicantDetail from './ApplicantDetail.tsx'
import ClosedApplicants from './ClosedApplicants.tsx'
import PostingLink from './PostingLink.tsx'
import StageBoard from './StageBoard.tsx'

interface Props {
  posting: PostingListItem
  boardState: RecruitState['boardState']
  boardError: string | null
  board: RecruitState['board']
  columns: BoardColumn[]
  closed: Applicant[]
  selectedId: number | null
  selected: Applicant | undefined
  onRetry: () => void
  onToggle: (applicantId: number) => void
}

/** 공고를 펼쳤을 때의 내용. */
function PostingBoard({
  posting,
  boardState,
  boardError,
  board,
  columns,
  closed,
  selectedId,
  selected,
  onRetry,
  onToggle,
}: Props) {
  return (
    <>
      {posting.link && (
        <div>
          <PostingLink link={posting.link} />
        </div>
      )}

      {!posting.can_view_applicants && <p>초대받은 공고의 지원자만 볼 수 있습니다</p>}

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
          <div className="flex flex-wrap items-center gap-2">
            {board.interviewers.length === 0 ? (
              <span className="text-sm text-gray-500">초대된 면접관이 없습니다</span>
            ) : (
              board.interviewers.map((name, index) => (
                <span key={index} className="rounded-full bg-gray-200 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                  면접관 {name}
                </span>
              ))
            )}
          </div>
          {!!board.excluded_count && (
            <p role="alert" className="text-sm text-yellow-800">
              단계를 읽을 수 없는 지원자 {board.excluded_count}명이 있습니다. 시트의 현재_단계를 확인해 주세요
            </p>
          )}
          {board.applicants.length === 0 && <p className="text-sm text-gray-500">아직 지원자가 없습니다</p>}
          <StageBoard columns={columns} interviewers={board.interviewers} selectedId={selectedId} onToggle={onToggle} />
          <ClosedApplicants applicants={closed} selectedId={selectedId} onToggle={onToggle} />
          {selected && <ApplicantDetail applicant={selected} />}
        </>
      )}
    </>
  )
}

export default PostingBoard
