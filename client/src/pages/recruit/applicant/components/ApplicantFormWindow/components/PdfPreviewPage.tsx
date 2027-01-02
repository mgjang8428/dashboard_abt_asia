import type { PageSize, PdfPreview } from '../../../../../../model/recruit/pdfPreview.ts'
import { usePdfPage } from '../hooks/usePdfPage.ts'

interface Props {
  preview: PdfPreview
  number: number
  size: PageSize
  width: number
  box: HTMLElement
  onFail: () => void
}

/** 미리보기의 한 쪽. */
function PdfPreviewPage({ preview, number, size, width, box, onFail }: Props) {
  const ref = usePdfPage({ preview, number, width, box, onFail })

  return (
    <canvas
      ref={ref}
      width={0}
      height={0}
      role="img"
      aria-label={`이력서 ${number}쪽`}
      className="block w-full shrink-0 bg-white shadow"
      style={{ aspectRatio: `${size.width} / ${size.height}` }}
    />
  )
}

export default PdfPreviewPage
