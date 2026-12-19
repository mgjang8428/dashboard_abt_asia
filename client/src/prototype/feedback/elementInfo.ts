/** 피드백 대상 요소를 나중에 다시 찾기 위한 CSS 선택자. body부터 태그와 순번으로 길을 적는다. */
export function getSelector(element: Element): string {
  const parts: string[] = []
  let current: Element | null = element
  while (current && current !== document.body) {
    const tag = current.tagName.toLowerCase()
    const parent: Element | null = current.parentElement
    const sameTag = parent ? [...parent.children].filter((child) => child.tagName === current!.tagName) : []
    parts.unshift(sameTag.length > 1 ? `${tag}:nth-of-type(${sameTag.indexOf(current) + 1})` : tag)
    current = parent
  }
  return ['body', ...parts].join(' > ')
}

const kindByTag: Record<string, string> = {
  button: '버튼',
  a: '링크',
  table: '표',
  thead: '표 머리글',
  tr: '표 줄',
  td: '표 칸',
  th: '표 머리 칸',
  section: '영역',
  ul: '목록',
  li: '목록 항목',
  h1: '제목',
  h2: '제목',
  h3: '제목',
  h4: '제목',
  h5: '제목',
  img: '이미지',
  select: '선택 상자',
  input: '입력 칸',
  svg: '차트',
  header: '헤더',
  nav: '메뉴',
  footer: '푸터',
}

/** 사람이 알아볼 수 있는 요소 이름. 예: 영역 "인원 현황", 버튼 "지원자 목록". */
export function getElementLabel(element: Element): string {
  const tag = element.tagName.toLowerCase()
  const kind = kindByTag[tag] ?? '요소'
  // 영역처럼 큰 요소는 안쪽 제목을, 나머지는 자기 글자를 이름으로 쓴다.
  const heading = ['section', 'div', 'table', 'ul'].includes(tag) ? element.querySelector('h1,h2,h3,h4,h5') : null
  const text =
    element.getAttribute('aria-label') ??
    element.getAttribute('alt') ??
    (heading ?? element).textContent?.replace(/\s+/g, ' ').trim() ??
    ''
  const short = text.length > 30 ? `${text.slice(0, 30)}…` : text
  return short ? `${kind} "${short}"` : kind
}
