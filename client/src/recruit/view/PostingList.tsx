import { useId, type ReactNode } from 'react'
import { overdueText, postingCounts } from '../model/board.ts'
import type { PostingListItem } from '../model/postingApi.ts'
import PostingLink from './PostingLink.tsx'

const statusStyles: Record<string, string> = {
  진행: 'bg-green-100 text-green-800',
  마감: 'bg-gray-200 text-gray-600',
}

function StatusBadge({ status }: { status: string }) {
  const style = statusStyles[status.normalize('NFC').trim()] ?? 'border border-gray-300 text-gray-600'
  return status && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${style}`}>{status}</span>
}

interface RowProps {
  posting: PostingListItem
  expanded: boolean
  onToggle: (postingId: string) => void
  /** 펼친 내용. */
  children: ReactNode
}

/** 누르면 아래에 내용이 펼쳐지는 공고 줄. 줄마다 열의 너비를 같게 해 세로로 맞춘다. */
function ExpandableRow({ posting, expanded, onToggle, children }: RowProps) {
  const panelId = useId()
  const overdue = overdueText(posting.overdue_count)

  function toggle(button: HTMLButtonElement) {
    onToggle(posting.posting_id)
    // 위의 공고가 접히면서 누른 줄이 화면 밖으로 밀리면 보이게 한다
    requestAnimationFrame(() => button.scrollIntoView({ block: 'nearest' }))
  }

  return (
    <li className={`rounded-md border bg-white ${expanded ? 'border-blue-600 ring-1 ring-blue-600' : 'border-gray-200'}`}>
      <button
        type="button"
        onClick={(event) => toggle(event.currentTarget)}
        aria-expanded={expanded}
        aria-controls={panelId}
        className={`grid w-full grid-cols-[1rem_minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-2 px-4 py-3 text-left font-normal text-gray-700 xl:grid-cols-[1rem_minmax(0,1fr)_3.5rem_auto_6.5rem] ${
          expanded ? 'bg-blue-50 hover:bg-blue-100' : 'bg-transparent hover:bg-gray-50'
        }`}
      >
        <span aria-hidden="true" className="text-gray-500">
          {expanded ? '▼' : '▶'}
        </span>
        <span className="min-w-0 text-base font-bold text-gray-900 wrap-anywhere">{posting.title}</span>
        <span className="justify-self-start">
          <StatusBadge status={posting.status} />
        </span>
        <span className="col-span-3 col-start-2 row-start-2 grid grid-cols-3 gap-y-1 tabular-nums sm:grid-cols-[repeat(3,6.5rem)] md:grid-cols-[4rem_5.75rem_5.75rem_4rem_4rem_4rem] xl:col-span-1 xl:col-start-4 xl:row-start-1">
          {postingCounts(posting.stage_counts).map(({ stage, label, count }, index) => (
            <span
              key={stage}
              className={`whitespace-nowrap ${index > 0 ? "md:before:mr-2 md:before:text-gray-300 md:before:content-['·']" : ''} ${
                count === 0 ? 'text-gray-400' : ''
              }`}
            >
              {label} <span className="font-semibold">{count}</span>
            </span>
          ))}
        </span>
        <span className="justify-self-start xl:col-start-5 xl:row-start-1">
          {overdue && (
            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-amber-900">
              {overdue}
            </span>
          )}
        </span>
      </button>
      <div id={panelId} hidden={!expanded}>
        {expanded && <div className="flex flex-col gap-4 border-t border-gray-200 p-4">{children}</div>}
      </div>
    </li>
  )
}

interface Props {
  postings: PostingListItem[]
  expandedId: string | null
  onToggle: (postingId: string) => void
  /** 펼친 공고의 내용. */
  children: ReactNode
}

/** 공고 목록. 지원자를 볼 수 있는 공고가 하나도 없으면 펼칠 수 없고 링크만 보여준다. */
function PostingList({ postings, expandedId, onToggle, children }: Props) {
  const expandable = postings.some((posting) => posting.can_view_applicants)

  return (
    <ul className="flex flex-col gap-2">
      {postings.map((posting) =>
        expandable ? (
          <ExpandableRow
            key={posting.posting_id}
            posting={posting}
            expanded={posting.posting_id === expandedId}
            onToggle={onToggle}
          >
            {children}
          </ExpandableRow>
        ) : (
          <li
            key={posting.posting_id}
            className="flex flex-wrap items-center gap-3 rounded-md border border-gray-200 bg-white px-4 py-3"
          >
            <span className="min-w-0 flex-1 font-bold text-gray-900 wrap-anywhere">{posting.title}</span>
            <StatusBadge status={posting.status} />
            <PostingLink link={posting.link} />
          </li>
        ),
      )}
    </ul>
  )
}

export default PostingList
