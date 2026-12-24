import { toSrcDoc } from '../model/postingBody.ts'

/**
 * 공고 본문을 앱과 격리해 보여준다. sandbox에 allow-scripts와 allow-same-origin을 넣지 않는다.
 * 안의 높이를 알 수 없어 높이를 정해 두고 안에서 스크롤한다.
 */
function PostingBodyFrame({ bodyHtml }: { bodyHtml: string }) {
  return (
    <iframe
      title="공고 내용"
      sandbox="allow-popups allow-popups-to-escape-sandbox"
      srcDoc={toSrcDoc(bodyHtml)}
      className="h-96 w-full rounded-md border border-gray-200 bg-white"
    />
  )
}

export default PostingBodyFrame
