import { usePreviousApplication } from '../hooks/usePreviousApplication.ts'

/** 상세 칸의 "이전 지원" 줄. */
function PreviousApplication({ sourceApplicantId }: { sourceApplicantId: number }) {
  const previous = usePreviousApplication(sourceApplicantId)

  return (
    <div className="contents">
      <dt className="self-start py-1 font-normal text-gray-500">이전 지원</dt>
      <dd className="min-w-0 wrap-anywhere">
        {previous.state === 'found' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-gray-50 px-3 py-2">
            <div className="min-w-0">
              <p className="font-bold">{previous.title}</p>
              <p className="text-gray-500">{previous.text}</p>
            </div>
            <button
              type="button"
              onClick={previous.show}
              className="bg-transparent px-0 py-0 font-semibold text-blue-600 underline hover:bg-transparent"
            >
              이전 기록 보기
            </button>
          </div>
        ) : (
          <p className="py-1 text-gray-500">
            {previous.state === 'loading' ? '불러오는 중' : '이전 지원 정보를 찾을 수 없어요'}
          </p>
        )}
      </dd>
    </div>
  )
}

export default PreviousApplication
