/** 저장할 수 있는 본문의 글자 수. server와 같다. */
export const MAX_BODY_LENGTH = 45000

/** server가 저장하고 비교하는 모양. 줄바꿈을 맞추고 앞뒤 공백을 지운다. */
export function normalizeBody(bodyHtml: string): string {
  return bodyHtml.replace(/\r\n?/g, '\n').trim()
}

/** server처럼 센 글자 수. */
export function bodyLength(bodyHtml: string): number {
  return normalizeBody(bodyHtml).length
}

/** 예: "1,240 / 45,000자" */
export function bodyLengthText(length: number): string {
  return `${length.toLocaleString('en-US')} / ${MAX_BODY_LENGTH.toLocaleString('en-US')}자`
}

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
