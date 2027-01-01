import { useId } from 'react'
import PostingBodyFrame from '../../PostingBodyFrame.tsx'
import { usePostingEditor } from '../hooks/usePostingEditor.ts'

const bandStyle = 'bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-900'

/** 왼쪽에 HTML 입력 칸, 오른쪽에 미리보기. 좁은 화면에서는 위아래로 둔다. */
function PostingEditor() {
  const inputId = useId()
  const {
    draft,
    saving,
    error,
    previewDoc,
    lengthText,
    tooLong,
    pasteNotice,
    change,
    paste,
    areaRef,
    canFormat,
    format,
    save,
    cancel,
  } = usePostingEditor()

  return (
    <div className="flex flex-col gap-3">
      <div className="grid md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 md:pr-3">
          <div className={`${bandStyle} flex items-center justify-between gap-2`}>
            <label htmlFor={inputId}>HTML</label>
            <button
              type="button"
              onClick={format}
              disabled={!canFormat}
              className="-my-1 border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
            >
              줄 맞추기
            </button>
          </div>
          <textarea
            ref={areaRef}
            id={inputId}
            autoFocus
            spellCheck={false}
            value={draft}
            disabled={saving}
            onChange={(event) => change(event.target.value)}
            onPaste={paste}
            className="h-64 w-full resize-none font-mono md:h-[55vh]"
          />
        </div>
        <div className="mt-3 flex min-w-0 flex-col gap-2 md:mt-0 md:border-l md:border-gray-200 md:pl-3">
          <p className={bandStyle}>미리보기</p>
          <PostingBodyFrame srcDoc={previewDoc} title="미리보기" className="h-64 md:h-[55vh]" />
        </div>
      </div>

      <p role="status" className="text-sm text-yellow-800 empty:hidden">
        {pasteNotice}
      </p>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={`text-sm tabular-nums ${tooLong ? 'font-semibold text-red-700' : 'text-gray-500'}`}>
          {lengthText}
        </span>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={cancel}
            disabled={saving}
            className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            취소
          </button>
          <button type="button" onClick={save} disabled={saving || tooLong}>
            {saving ? '저장 중...' : '저장'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default PostingEditor
