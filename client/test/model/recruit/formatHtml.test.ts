import { describe, expect, it } from 'vitest'
import { formatHtml } from '../../../src/model/recruit/formatHtml.ts'
import { longHtml } from '../../support/longHtml.ts'

const lines = (...values: string[]) => values.join('\n')
const withoutSpace = (value: string) => value.replace(/[ \t\r\n\f]/g, '')

/** 결과를 돌려주면서 글자가 그대로인지, 다시 정리해도 같은지도 본다. */
function format(source: string) {
  const result = formatHtml(source)
  expect(withoutSpace(result)).toBe(withoutSpace(source))
  expect(formatHtml(result)).toBe(result)
  return result
}

describe('formatHtml', () => {
  it('한 줄로 된 본문을 블록마다 나누고 목록의 항목만 들여쓴다', () => {
    const source =
      '<h2>일본 온라인 MD</h2><h3>주요 업무</h3><ul><li>일본 온라인몰 상품 기획과 운영</li><li>월간 판매 계획과 프로모션 관리</li></ul><p>근무지: 서울</p>'

    expect(format(source)).toBe(
      lines(
        '<h2>일본 온라인 MD</h2>',
        '<h3>주요 업무</h3>',
        '<ul>',
        '  <li>일본 온라인몰 상품 기획과 운영</li>',
        '  <li>월간 판매 계획과 프로모션 관리</li>',
        '</ul>',
        '<p>근무지: 서울</p>',
      ),
    )
  })

  it('표는 겹친 만큼 들여쓰고 인라인 태그만 있는 블록은 한 줄로 둔다', () => {
    expect(format('<table><tbody><tr><td><p>글 <b>굵게</b></p></td><td></td></tr></tbody></table>')).toBe(
      lines(
        '<table>',
        '  <tbody>',
        '    <tr>',
        '      <td>',
        '        <p>글 <b>굵게</b></p>',
        '      </td>',
        '      <td></td>',
        '    </tr>',
        '  </tbody>',
        '</table>',
      ),
    )
  })

  it('글과 블록이 섞이면 블록 태그 옆에서만 나눈다', () => {
    expect(format('<div>앞 <b>a</b> <i>b</i><ul><li>c</li></ul>뒤</div>')).toBe(
      lines('<div>', '  앞 <b>a</b> <i>b</i>', '  <ul>', '    <li>c</li>', '  </ul>', '  뒤', '</div>'),
    )
  })

  it('인라인 태그 안의 블록은 그 블록 옆에서만 나눈다', () => {
    expect(format('<a href="#"><b>가</b> <i>나</i><div>다</div></a>')).toBe(
      lines('<a href="#"><b>가</b> <i>나</i>', '<div>다</div>', '</a>'),
    )
  })

  it('&nbsp;, 인라인 태그 사이의 공백, 글 중간의 줄바꿈은 그대로다', () => {
    expect(format('<p><b>a</b>  <i>b</i>\nc</p><p>&nbsp;</p>\u00a0<p>d</p>')).toBe(
      lines('<p><b>a</b>  <i>b</i>\nc</p>', '<p>&nbsp;</p>', '\u00a0', '<p>d</p>'),
    )
  })

  it('따옴표 안의 >는 태그의 끝이 아니다', () => {
    expect(format(`<div data-a="x></div><p>" title='>'><p>a < b</p></div>`)).toBe(
      lines(`<div data-a="x></div><p>" title='>'>`, '  <p>a < b</p>', '</div>'),
    )
  })

  it.each([
    '<pre>  <div><p>a</p></div>\n\n </pre>',
    '<textarea>  <p>a</p>  </textarea>',
    '<script>  if (a < b) x = "</div><p>"  </script>',
    '<style>  p { }\n </style>',
    '<!-- <div><p>a</p></div>  -->',
    '<div style="white-space: pre-wrap">  <p>a</p>  <p>b</p>  </div>',
  ])('%s의 안쪽은 바꾸지 않는다', (kept) => {
    expect(format(`<div><hr>${kept}<hr></div>`)).toBe(lines('<div>', '  <hr>', `  ${kept}`, '  <hr>', '</div>'))
  })

  it('display를 적은 태그 사이의 공백은 바꾸지 않는다', () => {
    const items = '<li style="display: inline-block">a</li><li style="display:inline-block">b</li> <li style="display:inline">c</li>'

    expect(format(`<ul>${items}</ul>`)).toBe(`<ul>${items}</ul>`)
  })

  it('닫는 태그가 빠져도 나눈다', () => {
    expect(format('<ul><li>a<li>b</ul><p>c<p>d<table><tr><td>e<tr><td>f</table>')).toBe(
      lines(
        '<ul>',
        '  <li>a',
        '  <li>b',
        '</ul>',
        '<p>c',
        '<p>d',
        '<table>',
        '  <tr>',
        '    <td>e',
        '  <tr>',
        '    <td>f',
        '</table>',
      ),
    )
  })

  it('짝이 없는 닫는 태그 옆의 공백은 그대로다', () => {
    expect(format('a </div> b')).toBe('a </div> b')
  })

  it.each(['', '   ', '글', '<', '<div', '<p class="a>b</p>  ', '<!-- 끝이 없음 <p>', '<script><p>', '<pre> a  ', '</p></p>', '<b><i></b></i>'])(
    '깨진 HTML %j도 글자를 잃지 않는다',
    (source) => {
      format(source)
    },
  )

  it('긴 HTML도 글자를 지킨다', () => {
    format(longHtml())
  })

  it.each(['<div>', '<li>', '<p', '<', '<!--', '<a ', '<span></div>', '<script>', ' '])(
    '%j가 반복되는 긴 글도 바로 끝난다',
    (unit) => {
      const source = unit.repeat(Math.ceil(45000 / unit.length))
      const started = performance.now()
      const result = formatHtml(source)

      expect(performance.now() - started).toBeLessThan(1000)
      expect(withoutSpace(result)).toBe(withoutSpace(source))
      expect(result.length).toBeLessThan(source.length * 20)
    },
  )
})
