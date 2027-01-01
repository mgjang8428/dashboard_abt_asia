import { usePreviousApplication } from '../hooks/usePreviousApplication.ts'
import DetailIcon from './DetailIcon.tsx'

/** 이름 아래의 재추천 한 줄. */
function PreviousApplication({ sourceApplicantId }: { sourceApplicantId: number }) {
  const previous = usePreviousApplication(sourceApplicantId)

  return (
    <div className="mt-2 flex items-start gap-1.5 text-xs text-gray-500">
      <DetailIcon name="again" />
      <p className="min-w-0 wrap-anywhere">
        재추천 ·{' '}
        {previous.state === 'found' ? (
          <>
            {previous.title}에서 {previous.text}{' '}
            <button
              type="button"
              onClick={previous.show}
              className="ml-1 bg-transparent px-0 py-0 text-xs font-semibold text-blue-600 underline hover:bg-transparent"
            >
              이전 기록 보기
            </button>
          </>
        ) : previous.state === 'loading' ? (
          '불러오는 중'
        ) : (
          '이전 지원 정보를 찾을 수 없어요'
        )}
      </p>
    </div>
  )
}

export default PreviousApplication
