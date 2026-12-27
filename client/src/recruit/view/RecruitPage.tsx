import { useRecruitPage } from '../viewmodel/useRecruitPage.ts'
import PostingBoard from './PostingBoard.tsx'
import PostingList from './PostingList.tsx'

function RecruitPage() {
  const {
    listState,
    listError,
    postings,
    canViewAny,
    expandedId,
    expanded,
    canRegister,
    addApplicant,
    bodyOpen,
    bodyState,
    bodyError,
    bodySrcDoc,
    retryBody,
    toggleBody,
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
    moveApplicant,
    editing,
    refresh,
    retryBoard,
    togglePosting,
    toggleApplicant,
  } = useRecruitPage()

  return (
    <main className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3>채용 공고</h3>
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

      {listState === 'ready' && postings.length === 0 && (
        <p className="text-sm text-gray-500">볼 수 있는 공고가 없습니다</p>
      )}

      {listState === 'ready' && postings.length > 0 && (
        <PostingList postings={postings} expandedId={expandedId} onToggle={togglePosting}>
          {expanded && (
            <PostingBoard
              posting={expanded}
              canViewAny={canViewAny}
              canRegister={canRegister}
              onAddApplicant={addApplicant}
              bodyOpen={bodyOpen}
              bodyState={bodyState}
              bodyError={bodyError}
              bodySrcDoc={bodySrcDoc}
              onRetryBody={retryBody}
              onToggleBody={toggleBody}
              boardState={boardState}
              boardError={boardError}
              board={board}
              interviewerChips={interviewerChips}
              canInvite={canInvite}
              columns={columns}
              closed={closed}
              names={names}
              selectedId={selectedId}
              detail={detail}
              canMove={canMove}
              moveError={moveError}
              onMove={moveApplicant}
              editing={editing}
              onRetry={retryBoard}
              onToggle={toggleApplicant}
            />
          )}
        </PostingList>
      )}
    </main>
  )
}

export default RecruitPage
