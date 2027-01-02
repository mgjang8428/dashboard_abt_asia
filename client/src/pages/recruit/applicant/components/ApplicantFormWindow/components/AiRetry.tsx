/** AI를 확인하지 못했을 때의 안내와 다시 시도. */
function AiRetry({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="alert" className="text-red-700">
        사용하는 AI를 확인하지 못했습니다
      </p>
      <button type="button" onClick={onRetry} className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
        다시 시도
      </button>
    </div>
  )
}

export default AiRetry
