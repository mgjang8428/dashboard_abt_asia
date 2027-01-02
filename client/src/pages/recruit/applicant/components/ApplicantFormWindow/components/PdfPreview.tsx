import { MAX_PREVIEW_PAGES } from '../../../../../../model/recruit/pdfPreview.ts'
import { usePdfPreview } from '../hooks/usePdfPreview.ts'
import PdfPreviewPage from './PdfPreviewPage.tsx'

const FAILURES = {
  password: '암호가 걸린 PDF라 미리 볼 수 없습니다',
  failed: '이력서를 미리 볼 수 없습니다',
}

/** 고른 PDF를 너비에 맞춰 위에서 아래로 보여준다. */
function PdfPreview({ file }: { file: File }) {
  const { state, box, setBox, width, fail } = usePdfPreview(file)

  return (
    <div
      ref={setBox}
      role="region"
      aria-label="이력서 미리보기"
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto [scrollbar-gutter:stable]"
    >
      {state.status !== 'ready' && (
        <p role="status" className="text-sm text-gray-500">
          {state.status === 'loading' ? '이력서를 불러오는 중...' : FAILURES[state.status]}
        </p>
      )}
      {state.status === 'ready' &&
        box &&
        state.preview.pages.map((size, index) => (
          <PdfPreviewPage
            key={index}
            preview={state.preview}
            number={index + 1}
            size={size}
            width={width}
            box={box}
            onFail={fail}
          />
        ))}
      {state.status === 'ready' && state.preview.truncated && (
        <p className="text-sm text-gray-500">{MAX_PREVIEW_PAGES}쪽까지만 보여줍니다. 전체는 크게 보기에서 볼 수 있어요</p>
      )}
    </div>
  )
}

export default PdfPreview
