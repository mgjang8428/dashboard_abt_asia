import type { RecruitState } from '../viewmodel/recruitStore.ts'
import PostingBodyFrame from './PostingBodyFrame.tsx'

interface Props {
  state: RecruitState['bodyState']
  error: string | null
  bodyHtml: string | null
  onRetry: () => void
}

/** 불러온 상태에 따라 공고 본문을 보여준다. */
function PostingBody({ state, error, bodyHtml, onRetry }: Props) {
  if (state === 'loading') return <p className="text-sm text-gray-500">불러오는 중</p>
  if (state === 'error') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
        <button type="button" onClick={onRetry}>
          다시 시도
        </button>
      </div>
    )
  }
  if (bodyHtml === null) return null
  if (bodyHtml.trim() === '') return <p className="text-sm text-gray-500">등록된 공고 내용이 없습니다</p>
  return <PostingBodyFrame bodyHtml={bodyHtml} />
}

export default PostingBody
