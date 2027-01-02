/** 복사 결과. 복사가 모두 막히면 복사할 글을 선택해 둔다. */
function CopyNotice({ status, text }: { status: 'idle' | 'copied' | 'manual'; text: string }) {
  return (
    <>
      <div role="status" className="flex justify-center">
        {status === 'copied' && (
          <span className="rounded-md bg-black px-3 py-2 text-sm text-white">✓ HTML을 복사했어요</span>
        )}
        {status === 'manual' && <span className="text-sm text-gray-700">Ctrl+C로 복사해 주세요</span>}
      </div>
      {status === 'manual' && (
        <textarea
          readOnly
          autoFocus
          rows={4}
          value={text}
          onFocus={(event) => event.target.select()}
          aria-label="복사할 HTML"
          className="w-full font-mono"
        />
      )}
    </>
  )
}

export default CopyNotice
