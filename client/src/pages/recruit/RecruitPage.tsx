import { useRecruitPage } from './hooks/useRecruitPage.ts'
import PostingBoard from './components/PostingBoard.tsx'
import PostingList from './posting/components/PostingList/PostingList.tsx'

function RecruitPage() {
  const { listState, listError, postings, expandedId, expanded, refresh, togglePosting } = useRecruitPage()

  return (
    <>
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
            <PostingBoard posting={expanded} />
          )}
        </PostingList>
      )}
    </>
  )
}

export default RecruitPage
