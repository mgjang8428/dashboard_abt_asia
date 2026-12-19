import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * 마크다운 글자 꾸미기. 패널 폭이 좁아 제목도 본문보다 조금만 크게 한다.
 * index.css의 기본 스타일(제목 크기 등)을 쓰지 않고 여기서 정한다.
 */
const components: Components = {
  h1: ({ children }) => <p className="mt-2 text-base font-bold text-gray-900 first:mt-0">{children}</p>,
  h2: ({ children }) => <p className="mt-2 text-sm font-bold text-gray-900 first:mt-0">{children}</p>,
  h3: ({ children }) => <p className="mt-2 text-sm font-semibold text-gray-900 first:mt-0">{children}</p>,
  h4: ({ children }) => <p className="mt-2 text-sm font-semibold text-gray-700 first:mt-0">{children}</p>,
  p: ({ children }) => <p className="my-1 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="my-1 list-disc pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-1 list-decimal pl-5">{children}</ol>,
  li: ({ children }) => <li className="my-0.5">{children}</li>,
  a: ({ href, children }) => (
    // 목록 항목을 눌러 요소를 강조하는 동작과 겹치지 않게, 링크를 누르면 링크만 열린다.
    <a href={href} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-600 underline">
      {children}
    </a>
  ),
  blockquote: ({ children }) => <blockquote className="my-1 border-l-2 border-gray-300 pl-2 text-gray-600">{children}</blockquote>,
  code: ({ children }) => <code className="rounded-xs bg-gray-100 px-1 font-mono text-xs">{children}</code>,
  pre: ({ children }) => <pre className="my-1 overflow-x-auto rounded-xs bg-gray-100 p-2 text-xs [&_code]:bg-transparent [&_code]:p-0">{children}</pre>,
  hr: () => <hr className="my-2 border-gray-200" />,
  table: ({ children }) => (
    <div className="my-1 overflow-x-auto">
      <table className="w-auto text-xs [&_td]:border [&_td]:border-gray-200 [&_td]:px-1.5 [&_td]:py-0.5 [&_th]:border [&_th]:border-gray-200 [&_th]:bg-gray-50 [&_th]:px-1.5 [&_th]:py-0.5">
        {children}
      </table>
    </div>
  ),
}

/** 설계·피드백 내용을 마크다운으로 보여준다. 표, 체크박스 등 GFM 문법도 된다. HTML 태그는 그대로 글자로 보인다. */
function Markdown({ children }: { children: string }) {
  return (
    <div className="text-sm break-words text-gray-900">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  )
}

export default Markdown
