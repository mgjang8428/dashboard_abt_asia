/**
 * 공고 수정 칸에 붙여넣은 것을 넣을 글자로 바꾼다(명세 0006의 10.1 "붙여넣기").
 * 허용한 태그와 속성만 새로 만들어 쓰고, 원래의 태그 글자는 옮기지 않는다.
 */

/** DOM의 Node에서 여기서 쓰는 것만 적는다. */
export interface PasteNode {
  nodeType: number
  nodeName: string
  nodeValue: string | null
  childNodes: ArrayLike<PasteNode>
  getAttribute?: (name: string) => string | null
}

export interface Clipboard {
  html: string
  text: string
  /** 클립보드에 든 이미지 파일의 수. */
  imageFiles: number
  /** 코드 편집기가 남긴 형식이 클립보드에 있는지. */
  fromCodeEditor?: boolean
}

export type Paste =
  /** 브라우저의 기본 붙여넣기에 맡긴다. */
  | { kind: 'default' }
  /** text를 넣는다. 비어 있으면 넣을 것 없이 빠진 이미지만 알린다. */
  | { kind: 'insert'; text: string; droppedImages: number }

const TAG_NAMES = [
  'a|abbr|address|area|article|aside|audio|b|base|blockquote|body|br|button|canvas|caption|center|cite|code|col|colgroup',
  'data|datalist|dd|del|details|dfn|dialog|div|dl|dt|em|embed|fieldset|figcaption|figure|font|footer|form|h[1-6]|head',
  'header|hr|html|i|iframe|img|input|ins|kbd|label|legend|li|link|main|map|mark|menu|meta|meter|nav|noscript|object|ol',
  'optgroup|option|output|p|param|path|picture|pre|progress|q|s|samp|script|search|section|select|slot|small|source|span',
  'strong|style|sub|summary|sup|svg|table|tbody|td|template|textarea|tfoot|th|thead|time|title|tr|track|u|ul|var|video|wbr',
].join('|')

/** 값 없이 쓰는 속성. 아무 낱말이나 속성으로 보면 `a<b and c>d` 같은 글이 태그가 된다. */
const BARE_ATTRIBUTES =
  'allowfullscreen|async|autofocus|autoplay|checked|compact|contenteditable|controls|default|defer|disabled|download|formnovalidate|hidden|inert|ismap|itemscope|loop|multiple|muted|noresize|noshade|novalidate|nowrap|open|playsinline|readonly|required|reversed|selected|data-[\\w-]+'

/**
 * 주석, 닫는 태그, 속성이 없거나 `=`나 값 없는 속성이 있는 여는 태그. `a < b`, `1<2`는 태그가 아니다.
 * 긴 글에서 느려지지 않게 `=`의 앞은 `=`를 빼고 찾는다.
 */
const HTML_CODE = new RegExp(
  `<!--|<!doctype\\s|</[a-z][a-z0-9:-]*\\s*>|<(?:${TAG_NAMES})(?:\\s*/?>|\\s[^<>=]*=[^<>]*>|(?:\\s+(?:${BARE_ATTRIBUTES}))+\\s*/?>)`,
  'i',
)

export function looksLikeHtml(text: string): boolean {
  return HTML_CODE.test(text)
}

function parseHtml(html: string): PasteNode {
  // DOMParser로 만든 문서는 스크립트를 실행하지 않고 이미지를 불러오지 않는다
  return new DOMParser().parseFromString(html, 'text/html').body as unknown as PasteNode
}

/**
 * 코드 편집기에서 복사한 모양인지 본다. 맨 바깥 요소 하나가 `<pre>`이거나 고정폭 글꼴, `white-space: pre`를 쓴다.
 * 웹페이지의 글 중간에 있는 코드 블록은 맨 바깥에 혼자 있지 않다.
 */
function isEditorCode(root: PasteNode): boolean {
  const outer = Array.from(root.childNodes).filter((node) => {
    if (node.nodeType === 3) return (node.nodeValue ?? '').trim() !== ''
    return node.nodeType === 1 && !/^(meta|style|br)$/i.test(node.nodeName)
  })
  const [first] = outer
  if (outer.length !== 1 || first.nodeType !== 1) return false
  const style = first.getAttribute?.('style') ?? ''
  return first.nodeName.toLowerCase() === 'pre' || /font-family:[^;]*monospace|white-space:\s*pre(?![-\w])/i.test(style)
}

export function readPaste({ html, text, imageFiles, fromCodeEditor }: Clipboard, parse = parseHtml): Paste {
  // HTML 코드는 글자를 하나도 바꾸지 않아야 하므로 text/plain을 넣는 기본 동작에 맡긴다
  // 온전한 태그가 없는 코드 조각은 편집기에서 복사한 것인지로 알아본다
  if (fromCodeEditor || looksLikeHtml(text)) return { kind: 'default' }
  if (html) {
    const root = parse(html)
    if (isEditorCode(root)) return { kind: 'default' }
    const converted = toCleanHtml(root)
    if (converted.text || converted.droppedImages) return { kind: 'insert', ...converted }
  }
  if (!text && imageFiles > 0) return { kind: 'insert', text: '', droppedImages: imageFiles }
  return { kind: 'default' }
}

/** break는 태그는 벗기지만 줄은 나눠야 하는 자리다. */
type Piece = { kind: 'inline' | 'block'; html: string } | { kind: 'break' }

interface Context {
  /** pre 안에서는 줄바꿈을 살린다. */
  pre: boolean
  linked: boolean
  dropped: { images: number }
}

const BREAK: Piece = { kind: 'break' }
const inline = (html: string): Piece => ({ kind: 'inline', html })
const block = (html: string): Piece => ({ kind: 'block', html })

/** 안의 내용까지 빼는 태그. */
const REMOVED = new Set(
  'script style noscript template iframe object embed svg math head title meta link canvas audio video select textarea'.split(' '),
)
/** 벗기지만 앞뒤로 줄을 나누는 태그. */
const LINE_TAGS = new Set(
  'address article aside blockquote body center dd details dialog div dl dt fieldset figcaption figure footer form header hr main nav pre section summary'.split(
    ' ',
  ),
)
const FORMAT_TAGS = new Set(['b', 'strong', 'i', 'em', 'u'])
const TEXT_BLOCKS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'caption'])
const GROUPS = new Set(['ul', 'ol', 'table', 'thead', 'tbody', 'tfoot', 'tr'])

export function toCleanHtml(root: PasteNode): { text: string; droppedImages: number } {
  const context: Context = { pre: false, linked: false, dropped: { images: 0 } }
  const text = trimLine(toFlow(children(root, context)))
  return { text, droppedImages: context.dropped.images }
}

function children(node: PasteNode, context: Context): Piece[] {
  const pieces: Piece[] = []
  for (let i = 0; i < node.childNodes.length; i++) {
    for (const piece of convert(node.childNodes[i], context)) pieces.push(piece)
  }
  return pieces
}

function convert(node: PasteNode, context: Context): Piece[] {
  if (node.nodeType === 3) return convertText(node.nodeValue ?? '', context.pre)
  if (node.nodeType !== 1) return []
  const tag = node.nodeName.toLowerCase()
  const attribute = (name: string) => node.getAttribute?.(name) ?? ''

  if (REMOVED.has(tag)) return []
  if (tag === 'br') return [inline('<br>')]
  if (tag === 'img') return convertImage(attribute('src').trim(), attribute('alt'), context)

  if (tag === 'a') {
    const href = attribute('href').trim()
    if (!/^(https?|mailto):/i.test(href)) return children(node, context)
    const content = children(node, { ...context, linked: true })
    const open = `<a href="${escapeAttribute(href)}">`
    if (content.every((piece) => piece.kind === 'inline')) return wrap(open, '</a>', content)
    const inner = toFlow(content)
    return inner ? [block(`${open}\n${inner}\n</a>`)] : []
  }

  const content = children(node, { ...context, pre: context.pre || tag === 'pre' })

  if (TEXT_BLOCKS.has(tag)) {
    const inner = toLines(content)
    return hasContent(inner) ? [block(`<${tag}>${inner}</${tag}>`)] : [BREAK]
  }
  if (tag === 'li') {
    const inner = toLines(content)
    return hasContent(inner) ? [block(`<li>${inner}</li>`)] : []
  }
  if (tag === 'td' || tag === 'th') {
    const spans = ['colspan', 'rowspan']
      .filter((name) => /^\d+$/.test(attribute(name)) && Number(attribute(name)) > 1)
      .map((name) => ` ${name}="${attribute(name)}"`)
      .join('')
    return [block(`<${tag}${spans}>${toLines(content)}</${tag}>`)]
  }
  if (GROUPS.has(tag)) {
    // 태그 사이의 공백은 버린다
    const items = content.flatMap((piece) => (piece.kind !== 'break' && piece.html.trim() ? [piece.html] : []))
    return items.length ? [block(`<${tag}>\n${items.join('\n')}\n</${tag}>`)] : []
  }
  if (LINE_TAGS.has(tag)) return [BREAK, ...content, BREAK]

  // Google 문서는 전체를 굵지 않은 <b>로 감싸고, 굵게와 기울임을 style로 적는다
  const style = attribute('style').toLowerCase()
  const notBold = /font-weight:\s*(normal|[1-5]00)/.test(style)
  if (FORMAT_TAGS.has(tag)) {
    const allInline = content.every((piece) => piece.kind === 'inline')
    return allInline && !(tag === 'b' && notBold) ? wrap(`<${tag}>`, `</${tag}>`, content) : content
  }
  if (!style || !content.every((piece) => piece.kind === 'inline')) return content
  let result = content
  if (!context.linked && /text-decoration[^;]*underline/.test(style)) result = wrap('<u>', '</u>', result)
  if (/font-style:\s*italic/.test(style)) result = wrap('<i>', '</i>', result)
  if (/font-weight:\s*(bold|[6-9]00)/.test(style)) result = wrap('<b>', '</b>', result)
  return result
}

function convertText(value: string, pre: boolean): Piece[] {
  // 줄바꿈 없는 공백(&nbsp;)은 그대로 둔다
  const collapse = (line: string) => escapeText(line.replace(/[ \t\r\n\f]+/g, ' '))
  const html = pre ? value.split(/\r?\n/).map(collapse).join('<br>\n') : collapse(value)
  return html ? [inline(html)] : []
}

function convertImage(src: string, alt: string, context: Context): Piece[] {
  if (!/^https:\/\//i.test(src)) {
    context.dropped.images++
    return []
  }
  const description = alt ? ` alt="${escapeAttribute(alt)}"` : ''
  return [inline(`<img src="${escapeAttribute(src)}"${description} style="max-width:100%">`)]
}

/** 글을 태그로 감싼다. 빈 태그는 만들지 않고 공백과 줄바꿈만 남긴다. */
function wrap(open: string, close: string, content: Piece[]): Piece[] {
  const inner = content.map((piece) => (piece.kind === 'break' ? '' : piece.html)).join('')
  return hasContent(inner) ? [inline(open + inner + close)] : content
}

/** 글이 이어지는 부분을 모은다. 블록과 break가 부분을 나눈다. */
function split(pieces: Piece[]): Piece[] {
  const parts: Piece[] = []
  let run: string[] = []
  const flush = () => {
    if (run.length) parts.push(inline(run.join('')))
    run = []
  }
  for (const piece of pieces) {
    if (piece.kind === 'inline') {
      run.push(piece.html)
    } else {
      flush()
      parts.push(piece)
    }
  }
  flush()
  return parts
}

/** 바깥의 흐름. 벗긴 태그 때문에 나뉜 글은 문단으로 만들어 줄이 붙지 않게 한다. */
function toFlow(pieces: Piece[]): string {
  const parts = split(pieces)
  const lines: string[] = []
  parts.forEach((part, index) => {
    if (part.kind === 'break') return
    if (part.kind === 'block') {
      lines.push(part.html)
    } else if (hasContent(part.html)) {
      const separated = parts[index - 1]?.kind === 'break' || parts[index + 1]?.kind === 'break'
      lines.push(separated ? `<p>${trimLine(part.html)}</p>` : part.html.replace(/^ +| +$/g, ''))
    } else if (part.html.includes('<br>')) {
      lines.push(part.html.trim())
    }
  })
  return lines.join('\n')
}

/** 문단, 목록 항목, 칸의 안쪽. 문단을 만들 수 없는 곳이라 나뉜 글은 <br>로 나눈다. */
function toLines(pieces: Piece[]): string {
  let result = ''
  let afterText = false
  for (const part of split(pieces)) {
    if (part.kind === 'break') continue
    const isText = part.kind === 'inline'
    const html = isText ? trimLine(part.html) : part.html
    if (!html) continue
    if (result) result += isText && afterText ? '<br>\n' : '\n'
    result += html
    afterText = isText
  }
  return result
}

const hasContent = (html: string) => html.replace(/<br>|\s/g, '') !== ''

/** 줄의 앞뒤에 남은 공백과 <br>을 지운다. */
const trimLine = (html: string) => html.replace(/^(?:[ \n]|<br>)+|(?:[ \n]|<br>)+$/g, '')

const escapeText = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const escapeAttribute = (value: string) => escapeText(value).replace(/"/g, '&quot;')
