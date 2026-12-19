/**
 * 피드백 대상이 될 요소. 누른 요소에서 위로 올라가며 HTML id가 붙은 가장 가까운 요소를 고른다.
 * id가 붙은 요소가 없으면(앱 바깥 틀인 #root까지 올라가면) 누른 요소를 그대로 쓴다.
 */
export function getFeedbackTarget(element: Element): Element {
  const withId = element.closest('[id]')
  return withId && withId.id !== 'root' ? withId : element
}

/**
 * 피드백 대상 요소를 나중에 다시 찾기 위한 값. 시트의 '요소 위치' 열에 들어간다.
 * id가 있으면 '#id'(브라우저 개발자 도구에서 그대로 검색할 수 있다),
 * 없으면 body부터 태그와 순번으로 적은 CSS 선택자.
 */
export function getSelector(element: Element): string {
  if (element.id) return `#${element.id}`
  return getPathSelector(element)
}

/** 피드백의 '요소 위치' 값으로 지금 화면에서 요소를 찾는다. */
export function findElement(selector: string): Element | null {
  if (selector.startsWith('#')) return document.getElementById(selector.slice(1))
  try {
    return document.querySelector(selector)
  } catch {
    return null
  }
}

/** body부터 태그와 순번으로 적은 CSS 선택자. */
function getPathSelector(element: Element): string {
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
  div: '칸',
  dialog: '창',
}

/** 사람이 알아볼 수 있는 요소 이름. 예: 영역 "인원 현황", 버튼 "지원자 목록". */
export function getElementLabel(element: Element): string {
  const tag = element.tagName.toLowerCase()
  const kind = kindByTag[tag] ?? '요소'
  // 영역처럼 큰 요소는 안쪽 제목을, 나머지는 자기 글자를 이름으로 쓴다.
  const heading = ['section', 'div', 'table', 'ul'].includes(tag) ? element.querySelector('h1,h2,h3,h4,h5') : null
  // 글자는 화면에 보이는 첫 줄만 쓴다. 예: 카드 "퇴사율"
  const source = (heading ?? element) as HTMLElement
  const firstLine = (source.innerText ?? source.textContent ?? '').split('\n').map((line) => line.trim()).find(Boolean)
  const text = element.getAttribute('aria-label') ?? element.getAttribute('alt') ?? firstLine ?? ''
  const short = text.length > 30 ? `${text.slice(0, 30)}…` : text
  return short ? `${kind} "${short}"` : kind
}
