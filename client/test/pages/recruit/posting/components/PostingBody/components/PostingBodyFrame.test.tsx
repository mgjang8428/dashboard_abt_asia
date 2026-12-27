import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { toSrcDoc } from '../../../../../../../src/model/recruit/postingBody.ts'
import PostingBodyFrame from '../../../../../../../src/pages/recruit/posting/components/PostingBody/components/PostingBodyFrame.tsx'

const body = '<base target="_self"><script>alert(1)</script>'

describe('PostingBodyFrame', () => {
  it('sandbox에는 새 탭 열기만 있고 allow-scripts와 allow-same-origin이 없다', () => {
    const html = renderToStaticMarkup(<PostingBodyFrame srcDoc={toSrcDoc(body)} />)

    expect(html.match(/sandbox="([^"]*)"/)?.[1]).toBe('allow-popups allow-popups-to-escape-sandbox')
    expect(html).not.toContain('<script>')
  })

  it('srcdoc은 CSP와 새 탭 base를 본문보다 앞에 둔다', () => {
    const srcDoc = toSrcDoc(body)

    expect(srcDoc).toContain(`content="default-src 'none'; img-src https:; style-src 'unsafe-inline'"`)
    expect(srcDoc.indexOf('Content-Security-Policy')).toBeLessThan(srcDoc.indexOf(body))
    expect(srcDoc.indexOf('<base target="_blank">')).toBeGreaterThan(-1)
    expect(srcDoc.indexOf('<base target="_blank">')).toBeLessThan(srcDoc.indexOf(body))
  })
})
