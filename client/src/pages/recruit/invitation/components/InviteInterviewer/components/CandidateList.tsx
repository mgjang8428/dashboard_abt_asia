interface Props {
  id: string
  candidates: { email: string; name: string; detail: string | null }[]
  /** 방향키로 고른 줄. 없으면 -1. */
  activeIndex: number
  onPick: (email: string) => void
}

/** 초대할 때 추천하는 사람 목록. 키보드는 입력 칸이 맡는다. */
function CandidateList({ id, candidates, activeIndex, onPick }: Props) {
  return (
    <ul
      id={id}
      role="listbox"
      aria-label="추천하는 사람"
      className="flex flex-col rounded-md border border-gray-300 py-1"
    >
      {candidates.map((candidate, index) => (
        <li
          key={candidate.email}
          id={`${id}-${index}`}
          role="option"
          aria-selected={index === activeIndex}
          // 누를 때 초점이 입력 칸에서 옮겨 가지 않게 한다
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(candidate.email)}
          className={`flex cursor-pointer flex-wrap items-baseline gap-x-3 px-3 py-1 break-all ${
            index === activeIndex ? 'bg-blue-50' : 'hover:bg-gray-50'
          }`}
        >
          <span className="text-sm font-medium text-gray-900">{candidate.name}</span>
          {candidate.detail && <span className="text-xs text-gray-500">{candidate.detail}</span>}
        </li>
      ))}
    </ul>
  )
}

export default CandidateList
