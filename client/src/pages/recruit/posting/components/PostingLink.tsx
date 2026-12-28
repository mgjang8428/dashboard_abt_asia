/** 공고 주소를 새 탭에서 연다. 주소가 없으면 아무것도 보여주지 않는다. */
function PostingLink({ link }: { link: string | null }) {
  if (!link) return null
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" className="shrink-0 text-sm">
      공고 보기 <span aria-hidden="true">↗</span>
    </a>
  )
}

export default PostingLink
