import { useEffect, useRef, useState } from 'react'

interface PostingHtmlEditorProps {
  title: string
  initialHtml: string
  onSave: (html: string) => void
  onClose: () => void
}

/**
 * 공고 원본(HTML) 편집 창. 왼쪽에서 HTML을 고치면 오른쪽 미리보기에 바로 반영된다.
 * 프로토타입용 아주 간단한 편집기다. 미리보기는 스크립트가 실행되지 않는 iframe(sandbox)에 그린다.
 */
function PostingHtmlEditor({ title, initialHtml, onSave, onClose }: PostingHtmlEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [html, setHtml] = useState(initialHtml)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  return (
    // ESC로 닫아도 onClose가 불린다.
    <dialog id="recruit-posting-html-editor" ref={dialogRef} onClose={onClose} className="w-full max-w-6xl">
      <div className="flex flex-col gap-4">
        <h4>원본 편집 · {title}</h4>
        {/* 시연용 안내. 저장해도 화면을 새로고침하면 사라진다. */}
        <p className="rounded-xs border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          실제 구현된 기능이 아닙니다.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label id="recruit-posting-html-editor-code" className="flex flex-col gap-1">
            HTML
            <textarea
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              spellCheck={false}
              className="h-96 resize-none font-mono text-xs"
            />
          </label>
          {/* 미리보기 안(iframe)을 누르면 잡히지 않으므로 '미리보기' 글자를 눌러야 이 id가 잡힌다. */}
          <div id="recruit-posting-html-editor-preview" className="flex flex-col gap-1">
            <span className="text-sm font-medium text-gray-900">미리보기</span>
            <iframe
              title="공고 미리보기"
              sandbox=""
              srcDoc={html}
              className="h-96 w-full rounded-md border border-gray-300 bg-white"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
            취소
          </button>
          <button type="button" onClick={() => onSave(html)}>
            저장
          </button>
        </div>
      </div>
    </dialog>
  )
}

export default PostingHtmlEditor
