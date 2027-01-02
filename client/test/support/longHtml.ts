/** 저장 한도 길이의 긴 HTML. 이모지, 따옴표, 엔티티, 연속 공백, 빈 줄, 들여쓰기, 표를 담는다. */
export function longHtml(length = 45000): string {
  const block = [
    '<h2>담당 업무 😀👨‍👩‍👧</h2>',
    `<p class="a" data-b='c'>"큰따옴표" '작은따옴표' \`역따옴표\` &amp; &lt;p&gt; &nbsp; &#39;</p>`,
    '',
    '  <ul>',
    '\t<li>연속    공백\\n \\ $& $1 %20</li>',
    '  </ul>',
    '',
    '<table><tr><td>표</td></tr></table>',
    '',
  ].join('\n')
  const head = block.repeat(Math.floor(length / block.length) - 1)
  return `${head}<p>${'가'.repeat(length - head.length - 7)}</p>`
}
