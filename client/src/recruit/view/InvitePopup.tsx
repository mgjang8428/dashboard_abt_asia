import { useId } from 'react'
import { useInvite } from '../viewmodel/useInvite.ts'

/** 면접관 초대 창의 내용. 그리면 후보를 불러온다. */
function InvitePopup({ postingId }: { postingId: string }) {
  const listId = useId()
  const {
    loadState,
    error,
    saving,
    query,
    highlight,
    options,
    showRecentTitle,
    noResult,
    more,
    search,
    pressKey,
    invite,
  } = useInvite(postingId)

  return (
    <div
      role="dialog"
      aria-label="면접관 초대"
      className="absolute inset-x-0 top-full z-10 mt-1 flex flex-col gap-2 rounded-md border border-gray-200 bg-white p-3 shadow-xl sm:right-auto sm:w-72"
    >
      <input
        autoFocus
        role="combobox"
        aria-label="이름 검색"
        aria-expanded={options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={highlight === null ? undefined : `${listId}-${highlight}`}
        placeholder="이름 검색"
        value={query}
        readOnly={saving}
        onChange={(event) => search(event.target.value)}
        onKeyDown={(event) => {
          if (!['Enter', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
          event.preventDefault()
          pressKey(event.key, event.nativeEvent.isComposing)
        }}
        className="w-full"
      />
      {loadState === 'loading' && <p className="text-sm text-gray-500">불러오는 중</p>}
      {saving && <p className="text-sm text-gray-500">저장하는 중...</p>}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {showRecentTitle && <p className="text-xs font-semibold text-gray-500">최근 초대</p>}
      <ul id={listId} role="listbox" aria-label="초대할 사람" aria-busy={saving} className="flex flex-col">
        {options.map((option, index) => (
          <li
            key={option.id}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === highlight}
            // 검색 칸의 초점을 옮기지 않는다
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => invite(option.id)}
            className={`flex justify-between gap-3 rounded px-2 py-1.5 text-sm ${saving ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${
              index === highlight ? 'bg-blue-100' : 'hover:bg-gray-100'
            }`}
          >
            <span className="font-medium text-gray-900">{option.name}</span>
            <span className="text-right text-gray-500">{option.team}</span>
          </li>
        ))}
      </ul>
      {more && <p className="text-xs text-gray-500">이름을 더 입력해 주세요</p>}
      {noResult && (
        <p className="text-sm text-gray-500">
          결과가 없습니다. 계정이 없거나 차단된 사람은 나오지 않습니다. 사용자 관리에서 확인해 주세요
        </p>
      )}
    </div>
  )
}

export default InvitePopup
