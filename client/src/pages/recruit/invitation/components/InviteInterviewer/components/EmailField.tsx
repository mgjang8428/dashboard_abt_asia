import { useId, type RefObject } from 'react'
import type { useInvite } from '../hooks/useInvite.ts'
import CandidateList from './CandidateList.tsx'

interface Props {
  invite: ReturnType<typeof useInvite>
  inputRef: RefObject<HTMLInputElement | null>
  /** 입력 칸으로 초점을 옮긴 뒤 동작한다. */
  focusInputThen: (action: () => void) => void
}

/** 이메일 입력 칸과 초대 버튼, 추천 목록. */
function EmailField({ invite, inputRef, focusInputThen }: Props) {
  const listId = useId()
  const { email, saving, canSubmit, matches, highlighted, waiting, loadFailed } = invite
  const { change, submit, pick, pressArrow, pressEnter } = invite
  const listOpen = matches.length > 0
  const activeIndex = matches.findIndex((match) => match.email === highlighted)

  return (
    <>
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
    </>
  )
}

export default EmailField
