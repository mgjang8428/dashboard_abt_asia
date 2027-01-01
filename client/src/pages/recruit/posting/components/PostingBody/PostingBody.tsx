import PostingBodyFrame from '../PostingBodyFrame.tsx'
import { usePostingBody } from './hooks/usePostingBody.ts'

interface Props {
  /** 있으면 빈 본문 아래에 내용 작성 버튼을 둔다. */
  onWrite?: () => void
  /** 본문을 보여주는 칸의 높이. */
  frameClassName?: string
}

/** 불러온 상태에 따라 공고 본문을 보여준다. */
function PostingBody({ onWrite, frameClassName }: Props) {
  const { state, error, srcDoc, onRetry } = usePostingBody()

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
  if (srcDoc === null) return null
  if (srcDoc === '') {
    return (
      <div className="flex flex-col items-center gap-3 py-6">
        <p className="text-sm text-gray-500">아직 공고 내용이 없어요</p>
        {onWrite && (
          <button type="button" onClick={onWrite}>
            내용 작성
          </button>
        )}
      </div>
    )
  }
  return <PostingBodyFrame srcDoc={srcDoc} className={frameClassName} />
}

export default PostingBody
