import type { PostingListItem } from '../model/postingApi.ts'

interface Props {
  postings: PostingListItem[]
  postingId: string
  onSelect: (postingId: string) => void
}

function PostingPicker({ postings, postingId, onSelect }: Props) {
  return (
    <label className="flex min-w-0 items-center gap-2">
      공고
      <select value={postingId} onChange={(event) => onSelect(event.target.value)} className="min-w-0 max-w-full">
        {postings.map((posting) => (
          <option key={posting.posting_id} value={posting.posting_id}>
            {posting.title}
          </option>
        ))}
      </select>
    </label>
  )
}

export default PostingPicker
