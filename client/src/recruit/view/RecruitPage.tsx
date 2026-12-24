import { useRecruitPage } from '../viewmodel/useRecruitPage.ts'
import ApplicantDetail from './ApplicantDetail.tsx'
import ClosedApplicants from './ClosedApplicants.tsx'
import PostingLink from './PostingLink.tsx'
import PostingList from './PostingList.tsx'
import PostingPicker from './PostingPicker.tsx'
import StageBoard from './StageBoard.tsx'

function RecruitPage() {
  const {
    listState,
    listError,
    postings,
    canViewAny,
    posting,
    boardState,
    boardError,
    board,
    columns,
    closed,
    selectedId,
    selected,
    refresh,
    retryBoard,
    selectPosting,
    toggleApplicant,
  } = useRecruitPage()

  return (
    <main className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {canViewAny && posting ? (
          <PostingPicker postings={postings} postingId={posting.posting_id} onSelect={selectPosting} />
        ) : (
          <h3>채용 공고</h3>
        )}
        <button
          type="button"
          onClick={refresh}
          disabled={listState === 'loading'}
          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          새로고침
        </button>
      </div>

      {listState === 'loading' && <p className="text-sm text-gray-500">불러오는 중</p>}

      {listState === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-700">
            {listError}
          </p>
          <button type="button" onClick={refresh}>
            다시 시도
          </button>
        </div>
      )}

      {listState === 'ready' && postings.length === 0 && <p className="text-sm text-gray-500">등록된 공고가 없습니다</p>}

      {listState === 'ready' && postings.length > 0 && !canViewAny && <PostingList postings={postings} />}

      {canViewAny && posting && !posting.can_view_applicants && (
        <div className="flex flex-col items-start gap-2">
          <h3>{posting.title}</h3>
          <p className="text-sm text-gray-500">{posting.status}</p>
          <PostingLink link={posting.link} />
          <p>초대받은 공고의 지원자만 볼 수 있습니다</p>
        </div>
      )}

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

      {board && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h3>{board.posting.title}</h3>
            <span className="text-sm text-gray-500">{board.posting.status}</span>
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
          <StageBoard columns={columns} interviewers={board.interviewers} selectedId={selectedId} onToggle={toggleApplicant} />
          <ClosedApplicants
            key={board.posting.posting_id}
            applicants={closed}
            selectedId={selectedId}
            onToggle={toggleApplicant}
          />
          {selected && <ApplicantDetail applicant={selected} />}
        </>
      )}
    </main>
  )
}

export default RecruitPage
