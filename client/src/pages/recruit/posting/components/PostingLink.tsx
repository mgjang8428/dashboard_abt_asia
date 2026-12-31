/** 공고 주소를 새 탭에서 연다. 주소가 없으면 아무것도 보여주지 않는다. */
function PostingLink({ link, label = '공고 보기' }: { link: string | null; label?: string }) {
  if (!link) return null
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" className="shrink-0 text-sm">
      {label} <span aria-hidden="true">↗</span>
    </a>
  )
}

export default PostingLink
