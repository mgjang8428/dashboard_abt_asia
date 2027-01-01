import { bodyLength, MAX_BODY_LENGTH } from './postingBody.ts'

// 글자를 토큰으로 나눠 토큰 사이의 공백만 바꾼다. DOM으로 다시 만들지 않으므로 태그, 속성, 글자는 원문 그대로다.

const words = (value: string) => new Set(value.split(' '))

/** 앞뒤의 공백이 모양에 영향을 주지 않는 태그. */
const BLOCK = words(
  'address article aside blockquote body caption center col colgroup dd details dialog dir div dl dt fieldset ' +
    'figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html li main menu nav ol p pre section ' +
    'summary table tbody td tfoot th thead tr ul',
)
const VOID = words('area base br col embed hr img input link meta param source track wbr')
/** 안쪽을 태그로 읽지 않는 태그. */
const RAW_TEXT = words('iframe noembed noframes noscript script style textarea title xmp')
const HEADING = words('h1 h2 h3 h4 h5 h6')
/** 닫지 않은 p를 끝내는 태그. */
const CLOSES_P = words(
  'address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer form ' +
    'h1 h2 h3 h4 h5 h6 header hgroup hr main menu nav ol p pre section summary table ul',
)
/** 닫는 태그를 빠뜨린 태그를 끝내는 규칙: [끝나는 태그, 더 바깥은 찾지 않는 태그] */
const IMPLIED: Record<string, [Set<string>, Set<string>]> = {
  li: [words('li'), words('ul ol menu table td th')],
  dt: [words('dt dd'), words('dl table td th')],
  dd: [words('dt dd'), words('dl table td th')],
  tr: [words('tr'), words('table tbody thead tfoot')],
  td: [words('td th'), words('tr table')],
  th: [words('td th'), words('tr table')],
  tbody: [words('tbody thead tfoot'), words('table')],
  thead: [words('tbody thead tfoot'), words('table')],
  tfoot: [words('tbody thead tfoot'), words('table')],
}
const P_SCOPE = words('button caption html object table td th')

/** 깨진 HTML에서 태그가 끝없이 겹치면 결과가 너무 커지므로 들여쓰기는 여기까지만 늘린다. */
const MAX_DEPTH = 20

interface Token {
  /** 원문 그대로의 글자. 앞뒤 공백은 space에 따로 둔다. */
  value: string
  space: string
  tag?: { name: string; closing: boolean; selfClosing: boolean; style: string }
}

const isSpace = (char: string) => char === ' ' || char === '\n' || char === '\t' || char === '\r' || char === '\f'
const isNameEnd = (char: string) => char === '' || char === '/' || char === '>' || isSpace(char)
const isTagStart = (source: string, at: number) => /^<(?:[a-zA-Z]|\/[a-zA-Z]|!|\?)/.test(source.slice(at, at + 3))

/** start의 `<`에서 태그를 읽는다. 따옴표 안의 `>`는 끝이 아니다. 끝나지 않으면 null. */
function readTag(source: string, start: number) {
  const closing = source[start + 1] === '/'
  let at = start + (closing ? 2 : 1)
  const nameStart = at
  while (!isNameEnd(source.charAt(at))) at++
  const name = source.slice(nameStart, at).toLowerCase()
  let style: string | undefined
  let selfClosing = false
  while (at < source.length) {
    const char = source[at]
    if (char === '>') return { end: at + 1, tag: { name, closing, selfClosing, style: style ?? '' } }
    selfClosing = char === '/'
    if (isSpace(char) || char === '/') {
      at++
      continue
    }
    const attributeStart = at++
    while (!isNameEnd(source.charAt(at)) && source[at] !== '=') at++
    const attribute = source.slice(attributeStart, at).toLowerCase()
    while (isSpace(source.charAt(at))) at++
    if (source[at] !== '=') continue
    at++
    while (isSpace(source.charAt(at))) at++
    const quote = source[at]
    let value: string
    if (quote === '"' || quote === "'") {
      const close = source.indexOf(quote, at + 1)
      if (close < 0) return null
      value = source.slice(at + 1, close)
      at = close + 1
    } else {
      const valueStart = at
      while (at < source.length && source[at] !== '>' && !isSpace(source[at])) at++
      value = source.slice(valueStart, at)
    }
    if (attribute === 'style') style ??= value
  }
  return null
}

function tokenize(source: string) {
  const tokens: Token[] = []
  let space = ''
  /** 앞뒤 공백을 떼어 글을 넣는다. */
  function pushText(from: number, to: number) {
    let start = from
    let end = to
    while (start < end && isSpace(source[start])) start++
    while (end > start && isSpace(source[end - 1])) end--
    space += source.slice(from, start)
    if (start === end) return
    tokens.push({ value: source.slice(start, end), space })
    space = source.slice(end, to)
  }
  function push(value: string, tag?: Token['tag']) {
    tokens.push({ value, space, tag })
    space = ''
  }

  let textStart = 0
  let at = source.indexOf('<')
  while (at >= 0) {
    if (!isTagStart(source, at)) {
      at = source.indexOf('<', at + 1)
      continue
    }
    pushText(textStart, at)
    let end: number
    let tag: Token['tag']
    if (source.startsWith('<!--', at)) {
      const close = source.indexOf('-->', at + 2)
      end = close < 0 ? source.length : close + 3
    } else if (source[at + 1] === '!' || source[at + 1] === '?') {
      const close = source.indexOf('>', at)
      end = close < 0 ? source.length : close + 1
    } else {
      const read = readTag(source, at)
      end = read?.end ?? source.length
      tag = read?.tag
    }
    push(source.slice(at, end), tag)
    if (tag && !tag.closing && RAW_TEXT.has(tag.name) && !tag.selfClosing) {
      const closeTag = new RegExp(`</${tag.name}(?=[\\s/>])`, 'gi')
      closeTag.lastIndex = end
      const close = closeTag.exec(source)?.index ?? source.length
      if (close > end) push(source.slice(end, close))
      end = close
    }
    textStart = end
    at = source.indexOf('<', end)
  }
  pushText(textStart, source.length)
  return { tokens, trailing: space }
}

interface Element {
  name: string
  /** 앞뒤에서 줄을 나눌 수 있는지 */
  block: boolean
  /** 안쪽 공백을 그대로 둬야 하는지 */
  preserve: boolean
  /** 안에 블록이 있는지. 없으면 여는 태그부터 닫는 태그까지 나누지 않는다. */
  container: boolean
}

interface Place {
  block: boolean
  depth: number
  preserved: boolean
  opens?: Element
  closes?: Element
}

/** 토큰마다 어느 요소 안에 있는지 계산한다. 닫는 태그가 빠진 요소는 브라우저처럼 끝낸다. */
function locate(tokens: Token[]): { places: Place[]; preserved: boolean } {
  const stack: Element[] = []
  const openCount = new Map<string, number>()
  let depth = 0
  let preserveCount = 0

  function pop() {
    const element = stack.pop()!
    openCount.set(element.name, openCount.get(element.name)! - 1)
    if (element.block) depth--
    if (element.preserve) preserveCount--
    return element
  }
  function closeImplied(targets: Set<string>, boundaries: Set<string>) {
    if (![...targets].some((name) => openCount.get(name))) return
    for (let index = stack.length - 1; index >= 0; index--) {
      const { name } = stack[index]
      if (targets.has(name)) {
        while (stack.length > index) pop()
        return
      }
      if (boundaries.has(name)) return
    }
  }
  function markContainers() {
    for (let index = stack.length - 1; index >= 0 && !stack[index].container; index--) stack[index].container = true
  }

  const places = tokens.map(({ tag }): Place => {
    const preserved = preserveCount > 0
    if (!tag) return { block: false, depth, preserved }

    const { name, style } = tag
    if (tag.closing) {
      // 짝이 없는 닫는 태그는 브라우저가 무시하므로 블록의 경계로 보지 않는다
      if (!openCount.get(name)) return { block: false, depth, preserved }
      let element = pop()
      while (element.name !== name) element = pop()
      return { block: element.block, depth, preserved, closes: element }
    }

    if (CLOSES_P.has(name)) closeImplied(new Set(['p']), P_SCOPE)
    if (IMPLIED[name]) closeImplied(...IMPLIED[name])
    if (HEADING.has(name) && HEADING.has(stack.at(-1)?.name ?? '')) pop()

    // display를 직접 적은 태그는 옆의 공백이 보일 수 있어 블록으로 보지 않는다
    const block = BLOCK.has(name) && !/(?:^|;)\s*display\s*:/i.test(style)
    if (block) markContainers()
    const place: Place = { block, depth, preserved }
    if (VOID.has(name) || (tag.selfClosing && !BLOCK.has(name))) return place

    const preserve = name === 'pre' || name === 'listing' || /(?:^|;)\s*white-space(?:-collapse)?\s*:/i.test(style)
    const element = { name, block, preserve, container: false }
    stack.push(element)
    openCount.set(name, (openCount.get(name) ?? 0) + 1)
    if (block) depth++
    if (preserve) preserveCount++
    return { ...place, opens: element }
  })

  return { places, preserved: preserveCount > 0 }
}

/** 블록 태그의 앞뒤에서 줄을 나누고 안쪽을 2칸씩 들여쓴다. 그 밖의 글자는 하나도 바꾸지 않는다. */
export function formatHtml(source: string): string {
  const { tokens, trailing } = tokenize(source)
  if (tokens.length === 0) return source
  const { places, preserved } = locate(tokens)

  let result = ''
  tokens.forEach((token, index) => {
    const left = places[index - 1]
    const right = places[index]
    const insideLeaf =
      (right.closes && !right.closes.container) || (left?.opens && !left.opens.container && !right.block)
    const split = !right.preserved && !insideLeaf && (left?.block || right.block)
    if (!split) result += token.space
    else if (left) result += `\n${'  '.repeat(Math.min(right.depth, MAX_DEPTH))}`
    result += token.value
  })
  if (preserved || !places.at(-1)!.block) result += trailing
  return result
}

/** 수정 창에 처음 보여줄 글. 정리해서 저장 한도를 넘으면 저장할 수 있게 원문을 그대로 보여준다. */
export function toEditorText(bodyHtml: string): string {
  const formatted = formatHtml(bodyHtml)
  return bodyLength(formatted) > MAX_BODY_LENGTH ? bodyHtml : formatted
}
