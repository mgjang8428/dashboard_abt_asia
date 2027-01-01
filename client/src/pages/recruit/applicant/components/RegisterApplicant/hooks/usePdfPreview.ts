import { useCallback, useEffect, useState } from 'react'
import {
  openPdfPreview,
  toPreviewFailure,
  type PdfPreview,
  type PreviewFailure,
} from '../../../../../../model/recruit/pdfPreview.ts'

type State =
  | { status: 'loading' }
  | { status: PreviewFailure }
  | { status: 'ready'; preview: PdfPreview }

/** 고른 파일의 미리보기. 파일이 바뀌거나 사라지면 닫고, 늦게 온 결과는 버린다. */
export function usePdfPreview(file: File) {
  const [loaded, setLoaded] = useState<{ file: File; state: State } | null>(null)
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let opened: PdfPreview | null = null
    openPdfPreview(file, controller.signal).then(
      (preview) => {
        if (controller.signal.aborted) return void preview.close()
        opened = preview
        setLoaded({ file, state: { status: 'ready', preview } })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setLoaded({ file, state: { status: toPreviewFailure(error) } })
      },
    )
    return () => {
      controller.abort()
      void opened?.close()
    }
  }, [file])

  // 쪽을 상자의 너비에 맞춘다
  useEffect(() => {
    if (!box) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(box)
    return () => observer.disconnect()
  }, [box])

  const fail = useCallback(() => setLoaded({ file, state: { status: 'failed' } }), [file])

  const state: State = loaded?.file === file ? loaded.state : { status: 'loading' }
  return { state, box, setBox, width, fail }
}
