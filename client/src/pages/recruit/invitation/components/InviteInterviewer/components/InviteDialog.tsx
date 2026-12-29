import { useEffect, useId, useRef, useState } from 'react'
import { displayName } from '../../../../../../model/displayName.ts'
import type { InviteNotice } from '../../../../../../store/recruit/inviteStore.ts'
import { useInvite } from '../hooks/useInvite.ts'
import CandidateList from './CandidateList.tsx'

const secondary = 'shrink-0 border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50'

/** 확인을 받는 안내 상자. */
function NoticeBox({ notice, saving, onActivate }: { notice: InviteNotice; saving: boolean; onActivate: () => void }) {
  return (
    <div role="status" className="flex flex-col items-start gap-1 rounded-md bg-blue-50 p-3 text-sm break-words">
      {notice.kind === 'NOT_REGISTERED' ? (
        <>
          <p className="font-semibold text-blue-700">아직 등록되지 않은 이메일이에요</p>
          <p>초대하면 멤버로도 함께 등록돼요.</p>
          {!notice.isCompanyEmail && <p>회사 메일이 아니에요.</p>}
        </>
      ) : (
        <>
          <p className="font-semibold break-all text-blue-700">{displayName(notice.name, notice.accountEmail)} 님</p>
          <p>
            {notice.kind === 'BLOCKED'
              ? '차단된 계정이에요. 활성으로 바꾸고 초대할까요?'
              : '이미 초대됐지만 차단된 계정이에요. 활성으로 바꿀까요?'}
          </p>
          <button type="button" disabled={saving} onClick={onActivate} className="mt-1">
            {notice.kind === 'BLOCKED' ? '활성으로 바꾸고 초대' : '활성으로 바꾸기'}
          </button>
        </>
      )}
    </div>
  )
}

/** 면접관을 이메일로 초대하고, 초대된 사람을 보고, 취소하는 창. 그리면 바로 열린다. */
function InviteDialog({ postingId, onClose }: { postingId: string; onClose: () => void }) {
  const titleId = useId()
  const listId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  /** 그대로 두기를 눌러 초점을 돌려줄 줄. */
  const [returnId, setReturnId] = useState<number | null>(null)
  const {
    title,
    rows,
    saving,
    email,
    canSubmit,
    matches,
    highlighted,
    waiting,
    loadFailed,
    pick,
    pressArrow,
    pressEscape,
    notice,
    error,
    asking,
    cancelError,
    change,
    submit,
    pressEnter,
    activate,
    ask,
    keep,
    cancel,
  } = useInvite(postingId)

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal()
    }
    inputRef.current?.focus()
  }, [])

  /** 누른 버튼이 막히거나 사라져도 키보드로 이어서 쓸 수 있게 입력 칸으로 옮긴다. */
  function focusInputThen(action: () => void) {
    inputRef.current?.focus()
    action()
  }

  const listOpen = matches.length > 0
  const activeIndex = matches.findIndex((match) => match.email === highlighted)

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      // Esc의 기본 동작을 막으면 창의 cancel 이벤트가 생기지 않는다. 누르고 있을 때 창까지 닫히지 않게 한다
      onKeyDown={(event) => {
        if (event.key === 'Escape' && (event.repeat || pressEscape())) event.preventDefault()
      }}
      className="w-full max-w-md"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 id={titleId} className="font-bold">
              면접관 초대
            </h4>
            <p className="text-sm break-words text-gray-500">{title}</p>
          </div>
          <button
            type="button"
            aria-label="닫기"
            onClick={() => dialogRef.current?.close()}
            className="shrink-0 bg-transparent px-2 py-1 text-gray-500 hover:bg-gray-100"
          >
            ✕
          </button>
        </div>

        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            inputMode="email"
            autoComplete="off"
            aria-label="구글 이메일"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={listOpen}
            aria-controls={listOpen ? listId : undefined}
            aria-activedescendant={activeIndex < 0 ? undefined : `${listId}-${activeIndex}`}
            placeholder="구글 이메일 입력"
            value={email}
            readOnly={saving}
            onChange={(event) => change(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                // 글자를 조합하는 중이 아니면 커서가 움직이지 않게 한다
                if (!event.nativeEvent.isComposing) event.preventDefault()
                pressArrow(event.key === 'ArrowDown' ? 1 : -1, event.nativeEvent.isComposing)
                return
              }
              if (event.key !== 'Enter') return
              event.preventDefault()
              pressEnter(event.nativeEvent.isComposing, event.repeat)
            }}
            className="min-w-0 flex-1"
          />
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => focusInputThen(submit)}
            className="shrink-0 disabled:bg-gray-100 disabled:text-gray-400 disabled:opacity-100 disabled:hover:bg-gray-100"
          >
            초대
          </button>
        </div>

        {listOpen && (
          <CandidateList
            id={listId}
            candidates={matches}
            activeIndex={activeIndex}
            onPick={(value) => focusInputThen(() => pick(value))}
          />
        )}
        {waiting && <p className="text-sm text-gray-500">사람 목록을 불러오는 중...</p>}
        {loadFailed && (
          <p role="status" className="text-sm text-gray-500">
            사람 목록을 불러오지 못했어요. 이메일을 끝까지 적으면 초대할 수 있어요
          </p>
        )}

        {saving && <p className="text-sm text-gray-500">저장하는 중...</p>}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {notice && <NoticeBox notice={notice} saving={saving} onActivate={() => focusInputThen(activate)} />}

        {rows.length === 0 ? (
          <p className="text-sm text-gray-500">초대된 면접관이 없습니다</p>
        ) : (
          <>
            <h5 className="text-sm font-bold text-gray-500">초대된 면접관 {rows.length}명</h5>
            <ul className="flex flex-col divide-y divide-gray-200">
              {rows.map((row) => (
                <li key={row.id} className="py-2">
                  {asking === row.id ? (
                    <div key="asking" className="flex flex-col gap-1 rounded-md border border-gray-300 bg-gray-50 p-3 text-sm">
                      <p className="font-bold break-all text-gray-900">{row.name} 님의 초대를 취소할까요?</p>
                      <p>이 공고의 지원자를 바로 볼 수 없게 됩니다.</p>
                      <div className="mt-1 flex justify-end gap-2">
                        <button
                          type="button"
                          autoFocus
                          disabled={saving}
                          onClick={() => {
                            setReturnId(row.id)
                            keep()
                          }}
                          className={secondary}
                        >
                          그대로 두기
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => focusInputThen(cancel)}
                          className="px-3 py-1 text-xs"
                        >
                          초대 취소
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div key="row" className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium break-all text-gray-900">{row.name}</p>
                        {row.detail && <p className="text-xs break-all text-gray-500">{row.detail}</p>}
                      </div>
                      <button
                        type="button"
                        autoFocus={returnId === row.id}
                        disabled={saving}
                        onClick={() => {
                          setReturnId(null)
                          ask(row.id)
                        }}
                        className={secondary}
                      >
                        초대 취소
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        {cancelError && (
          <p role="alert" className="text-sm text-red-700">
            {cancelError}
          </p>
        )}
      </div>
    </dialog>
  )
}

export default InviteDialog
