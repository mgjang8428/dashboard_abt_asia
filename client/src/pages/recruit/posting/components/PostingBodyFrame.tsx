/**
 * 공고 본문을 앱과 격리해 보여준다. 본문 보기와 미리보기가 함께 쓴다.
 * sandbox에 allow-scripts와 allow-same-origin을 넣지 않는다. 안의 높이를 알 수 없어 높이를 정해 두고 안에서 스크롤한다.
 */
function PostingBodyFrame({
  srcDoc,
  title = '공고 내용',
  className = 'h-96',
}: {
  srcDoc: string
  title?: string
  className?: string
}) {
  return (
    <iframe
      title={title}
      sandbox="allow-popups allow-popups-to-escape-sandbox"
      srcDoc={srcDoc}
      className={`w-full rounded-md border border-gray-200 bg-white ${className}`}
    />
  )
}

export default PostingBodyFrame
