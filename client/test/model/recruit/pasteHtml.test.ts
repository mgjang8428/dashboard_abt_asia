import { describe, expect, it, vi } from 'vitest'
import { looksLikeHtml, readPaste, toCleanHtml, type PasteNode } from '../../../src/model/recruit/pasteHtml.ts'

// 테스트 환경에 DOM이 없어 DOMParser가 만드는 것과 같은 모양의 나무를 직접 만든다
type Child = PasteNode | string
const text = (value: string): PasteNode => ({ nodeType: 3, nodeName: '#text', nodeValue: value, childNodes: [] })
function el(name: string, attributes: Record<string, string> = {}, ...children: Child[]): PasteNode {
  return {
    nodeType: 1,
    nodeName: name.toUpperCase(),
    nodeValue: null,
    childNodes: children.map((child) => (typeof child === 'string' ? text(child) : child)),
    getAttribute: (key) => attributes[key] ?? null,
  }
}
const body = (...children: Child[]) => el('body', {}, ...children)
const clean = (...children: Child[]) => toCleanHtml(body(...children)).text

describe('looksLikeHtml', () => {
  it.each(['<p>a</p>', '끝</div>', '<br/>', '<BR>', '<!-- 주석 -->', '<img src="x">', '<!DOCTYPE html>', '<o:p></o:p>', '<td nowrap>', '<input disabled />', '<picture>', '<details open>'])(
    '%s는 HTML 코드다',
    (value) => expect(looksLikeHtml(value)).toBe(true),
  )

  it.each(['a < b', '1<2', 'a<b and c>d', 'if (a<b) x = y', '<담당 업무>', 'x -> y', '<3', ''])('%s는 글이다', (value) =>
    expect(looksLikeHtml(value)).toBe(false),
  )
})

it('긴 글도 태그를 바로 판별한다', () => {
  const started = performance.now()

  expect(looksLikeHtml(`<a ${'= '.repeat(50000)}`)).toBe(false)
  expect(looksLikeHtml(`<td${' nowrap'.repeat(20000)}`)).toBe(false)
  expect(performance.now() - started).toBeLessThan(1000)
})

describe('코드 편집기에서 복사한 조각', () => {
  // VS Code와 JetBrains가 클립보드에 넣는 모양
  const editors = [
    ['VS Code', el('div', { style: "font-family: Consolas, 'Courier New', monospace;white-space: pre;" }, el('div', {}, 'x'))],
    ['JetBrains', el('pre', { style: "font-family:'JetBrains Mono',monospace;" }, el('span', {}, 'x'))],
  ] as const
  const snippets = ['style="color:red"', '<p class="a"\n   id="b"', '.a { color: red }', '<td nowrap>', '<picture>', '&nbsp;a']

  it.each(editors)('%s에서 온 것은 그대로 붙여넣게 둔다', (_name, outer) => {
    const parse = () => body({ nodeType: 8, nodeName: '#comment', nodeValue: 'StartFragment', childNodes: [] }, outer, el('br'))

    for (const value of snippets) {
      expect(readPaste({ html: '<x>', text: value, imageFiles: 0 }, parse)).toEqual({ kind: 'default' })
    }
  })

  it('VS Code 형식이 있으면 변환하지 않는다', () => {
    const parse = () => body(el('p', {}, 'x'))

    expect(readPaste({ html: '<x>', text: 'x', imageFiles: 0, fromCodeEditor: true }, parse)).toEqual({ kind: 'default' })
  })

  it.each([
    ['글 중간의 코드 블록', body(el('p', {}, '글'), el('pre', {}, 'x'))],
    ['코드 블록으로 시작하는 글', body(el('pre', {}, 'x'), el('p', {}, '글'))],
    ['pre-wrap인 글', body(el('span', { style: 'white-space: pre-wrap' }, '글'))],
    ['Google 문서', body(el('b', { style: 'font-weight:normal' }, el('p', {}, el('span', { style: 'white-space:pre' }, '글'))))],
  ])('%s은 변환한다', (_name, root) => {
    expect(readPaste({ html: '<x>', text: '글', imageFiles: 0 }, () => root)).toMatchObject({ kind: 'insert' })
  })
})

describe('readPaste', () => {
  const parse = vi.fn(() => body(el('p', { style: 'color:red' }, '글')))

  it('HTML 코드는 색 정보가 함께 와도 바꾸지 않고 기본 붙여넣기에 맡긴다', () => {
    const paste = readPaste({ html: '<span style="color:red">&lt;p&gt;</span>', text: '<p>a</p>', imageFiles: 0 }, parse)

    expect(paste).toEqual({ kind: 'default' })
    expect(parse).not.toHaveBeenCalled()
  })

  it('웹페이지에서 복사한 것은 바꿔서 넣는다', () => {
    expect(readPaste({ html: '<p>글</p>', text: '글', imageFiles: 0 }, parse)).toEqual({
      kind: 'insert',
      text: '<p>글</p>',
      droppedImages: 0,
    })
  })

  it('서식 없는 글만 있으면 기본 붙여넣기에 맡긴다', () => {
    expect(readPaste({ html: '', text: '글', imageFiles: 0 }, parse)).toEqual({ kind: 'default' })
    expect(readPaste({ html: '', text: '글', imageFiles: 1 }, parse)).toEqual({ kind: 'default' })
  })

  it('이미지 파일만 있으면 넣지 않고 개수를 알린다', () => {
    expect(readPaste({ html: '', text: '', imageFiles: 2 }, parse)).toEqual({ kind: 'insert', text: '', droppedImages: 2 })
  })
})

describe('toCleanHtml', () => {
  it('허용한 태그와 속성만 남기고 script, style, on 속성, 주석을 뺀다', () => {
    const result = clean(
      el('style', {}, 'p{}'),
      { nodeType: 8, nodeName: '#comment', nodeValue: '주석', childNodes: [] },
      el('h2', { class: 'a', style: 'color:red', onclick: 'x()' }, '담당 업무'),
      el('script', {}, 'alert(1)'),
      el('p', { id: 'b' }, el('font', { color: 'red' }, '글'), el('strong', {}, '굵게'), el('em', {}, '기울임'), el('u', {}, '밑줄')),
    )

    expect(result).toBe('<h2>담당 업무</h2>\n<p>글<strong>굵게</strong><em>기울임</em><u>밑줄</u></p>')
  })

  it('글과 속성을 이스케이프한다', () => {
    const result = clean(el('p', {}, '<b> & "q"'), el('a', { href: 'https://example.com/?a=1&b="2"' }, '링크'))

    expect(result).toBe('<p>&lt;b&gt; &amp; "q"</p>\n<a href="https://example.com/?a=1&amp;b=&quot;2&quot;">링크</a>')
  })

  it.each(['javascript:alert(1)', '/a', '#top', ''])('링크 %s는 벗기고 글은 남긴다', (href) => {
    expect(clean(el('p', {}, el('a', { href }, '글')))).toBe('<p>글</p>')
  })

  it('mailto 링크는 남긴다', () => {
    expect(clean(el('a', { href: 'mailto:a@example.com' }, '메일'))).toBe('<a href="mailto:a@example.com">메일</a>')
  })

  it('https 이미지만 남기고 나머지는 센다', () => {
    const sources = ['data:image/png;base64,AA', 'blob:https://example.com/1', 'file:///C:/a.png', 'http://example.com/a.png', '/a.png', '']
    const result = toCleanHtml(
      body(
        el('img', { src: 'https://example.com/a.png', alt: '"설명"', onerror: 'x()', width: '10' }),
        ...sources.map((src) => el('img', { src })),
      ),
    )

    expect(result).toEqual({
      text: '<img src="https://example.com/a.png" alt="&quot;설명&quot;" style="max-width:100%">',
      droppedImages: sources.length,
    })
  })

  it('목록은 태그마다 줄을 바꾸고 빈 항목을 뺀다', () => {
    const result = clean(el('ul', {}, '\n  ', el('li', {}, el('div', {}, '하나')), el('li', {}, ' '), el('li', {}, '둘')))

    expect(result).toBe('<ul>\n<li>하나</li>\n<li>둘</li>\n</ul>')
  })

  it('중첩 div 안의 표가 살아 있고 colspan과 rowspan을 남긴다', () => {
    const table = el(
      'table',
      { border: '1' },
      el('tbody', {}, el('tr', {}, el('td', { colspan: '2', rowspan: '1', width: '9' }, 'a'), el('td', { rowspan: '3' }))),
    )

    expect(clean(el('div', {}, el('div', {}, table)))).toBe(
      '<table>\n<tbody>\n<tr>\n<td colspan="2">a</td>\n<td rowspan="3"></td>\n</tr>\n</tbody>\n</table>',
    )
  })

  it('벗긴 div의 줄은 붙지 않는다', () => {
    expect(clean(el('div', {}, '첫 줄'), el('div', {}, '둘째 줄'))).toBe('<p>첫 줄</p>\n<p>둘째 줄</p>')
    expect(clean(el('ul', {}, el('li', {}, el('div', {}, '가'), el('div', {}, '나'))))).toBe('<ul>\n<li>가<br>\n나</li>\n</ul>')
  })

  it('몇 글자만 복사하면 문단으로 감싸지 않는다', () => {
    expect(clean(el('span', {}, '몇 '), el('b', {}, '글자'))).toBe('몇 <b>글자</b>')
  })

  it('Google 문서를 감싼 <b>는 남기지 않고, style의 굵게, 기울임, 밑줄은 남긴다', () => {
    const result = clean(
      el(
        'b',
        { style: 'font-weight:normal', id: 'docs-internal-guid' },
        el('p', {}, el('span', { style: 'font-weight:700;font-style:italic;text-decoration:underline' }, '강조')),
        el('p', {}, el('span', { style: 'font-weight:400;text-decoration:none' }, '보통')),
      ),
    )

    expect(result).toBe('<p><b><i><u>강조</u></i></b></p>\n<p>보통</p>')
  })

  it('빈 태그를 정리하고 앞뒤의 줄바꿈을 뺀다', () => {
    expect(clean(el('br'), el('p', {}, el('b', {}, ' ')), el('div', {}), el('p', {}, '글'), el('h3', {}, el('br')), el('br'))).toBe(
      '<p>글</p>',
    )
  })

  it('pre의 줄바꿈은 <br>로 남긴다', () => {
    expect(clean(el('pre', {}, 'a\nb'))).toBe('<p>a<br>\nb</p>')
  })

  it('긴 글도 바로 바꾼다', () => {
    const rows = Array.from({ length: 5000 }, (_, i) => el('div', {}, el('span', {}, `줄 ${i}`)))

    expect(clean(...rows).split('\n')).toHaveLength(5000)
  })
})
