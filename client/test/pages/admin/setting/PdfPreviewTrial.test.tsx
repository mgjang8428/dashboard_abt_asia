// 임시 코드 (명세 0014의 7장 1단계 실험). PdfPreviewTrial.tsx와 함께 지운다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import PdfPreviewTrial from '../../../../src/pages/admin/setting/components/PdfPreviewTrial.tsx'

describe('이력서 미리보기 실험 (임시)', () => {
  it('안내와 PDF 파일 선택을 그린다', () => {
    const html = renderToStaticMarkup(<PdfPreviewTrial />)

    expect(html).toContain('이력서 미리보기 실험 (임시)')
    expect(html).toContain('지어낸 이력서만 골라 주세요')
    expect(html).toContain('accept="application/pdf"')
  })
})
