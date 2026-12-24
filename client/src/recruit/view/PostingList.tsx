import type { PostingListItem } from '../model/postingApi.ts'
import PostingLink from './PostingLink.tsx'

/** 보드를 볼 수 있는 공고가 없는 사람에게 보여주는 목록. */
function PostingList({ postings }: { postings: PostingListItem[] }) {
  return (
    <ul className="divide-y divide-gray-200 rounded-md border border-gray-200 bg-white">
      {postings.map((posting) => (
        <li key={posting.posting_id} className="flex flex-wrap items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1 font-medium text-gray-900">{posting.title}</span>
          <span className="text-sm text-gray-500">{posting.status}</span>
          <PostingLink link={posting.link} />
        </li>
      ))}
    </ul>
  )
}

export default PostingList
