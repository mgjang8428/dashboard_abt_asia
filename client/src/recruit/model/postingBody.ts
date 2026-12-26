/** https 이미지와 글 안의 스타일만 허용한다. */
const CONTENT_SECURITY_POLICY = "default-src 'none'; img-src https:; style-src 'unsafe-inline'"

/**
 * 본문을 보여줄 iframe의 문서. 본문은 거르지 않으므로 sandbox가 있는 iframe의 srcdoc으로만 쓴다.
 * CSP와 base는 본문에 적용되도록 앞에 둔다.
 */
export function toSrcDoc(bodyHtml: string): string {
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}">`,
    '<base target="_blank">',
    '<style>body{margin:12px;font-family:sans-serif;line-height:1.6;overflow-wrap:anywhere}img{max-width:100%}</style>',
    '</head><body>',
    bodyHtml,
    '</body></html>',
  ].join('')
}
