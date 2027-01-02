import { useId } from 'react'
import PostingBody from '../PostingBody/PostingBody.tsx'
import PostingLink from '../PostingLink.tsx'
import ConflictDialog from './components/ConflictDialog.tsx'
import CopyNotice from './components/CopyNotice.tsx'
import PostingEditor from './components/PostingEditor.tsx'
import UnsavedDialog from './components/UnsavedDialog.tsx'
import { usePostingDialog } from './hooks/usePostingDialog.ts'

/** 공고 내용을 보고, 관리자는 고치는 창. 그리면 바로 열린다. */
function PostingDialog({ title, link }: { title: string; link: string | null }) {
  const titleId = useId()
  const dialog = usePostingDialog()
  const { ref, isAdmin, editing, draft, saving, asking, empty, ready, copyStatus, bodyHtml } = dialog
  const { copyHtml, startEdit, requestClose, reopen, close, keepEditing, showLatest } = dialog

  return (
    <>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault()
          requestClose()
        }}
        onClose={reopen}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          if (!event.repeat) requestClose()
        }}
        className={`w-[calc(100%-1rem)] rounded-xl p-4 sm:p-6 ${editing ? 'max-w-6xl' : 'max-w-3xl'}`}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-200 pb-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
              <h4 id={titleId} className="font-bold">
                {editing ? '공고 수정' : '공고 내용'}
              </h4>
              <span className="text-sm text-gray-500 wrap-anywhere">{title}</span>
            </div>
            {!editing && (
              <div className="order-last flex w-full flex-wrap items-center justify-end gap-3 sm:order-none sm:w-auto">
                <PostingLink link={link} label="채용 사이트에서 보기" />
                {isAdmin && !empty && (
                  <>
                    <button
                      type="button"
                      onClick={copyHtml}
                      disabled={!ready}
                      className="border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-50"
                    >
                      HTML 복사
                    </button>
                    <button
                      type="button"
                      onClick={startEdit}
                      disabled={!ready}
                      className="border border-blue-600 bg-white px-3 py-1 text-blue-600 hover:bg-blue-50"
                    >
                      수정
                    </button>
                  </>
                )}
              </div>
            )}
            <button
              type="button"
              aria-label="닫기"
              onClick={requestClose}
              disabled={saving}
              className="shrink-0 bg-transparent px-2 py-1 text-gray-500 hover:bg-gray-100"
            >
              ✕
            </button>
          </div>

          {editing ? (
            <PostingEditor />
          ) : (
            <>
              <CopyNotice status={copyStatus} text={bodyHtml} />
              <PostingBody onWrite={isAdmin ? startEdit : undefined} frameClassName="h-[60vh]" />
            </>
          )}
        </div>
      </dialog>

      {/* 공고 창 안에 넣으면 확인 창의 close가 공고 창에도 전해지므로 밖에 둔다 */}
      {asking === 'unsaved' && <UnsavedDialog onClose={close} onKeep={keepEditing} />}
      {asking === 'conflict' && <ConflictDialog draft={draft} onShowLatest={showLatest} onKeep={keepEditing} />}
    </>
  )
}

export default PostingDialog
