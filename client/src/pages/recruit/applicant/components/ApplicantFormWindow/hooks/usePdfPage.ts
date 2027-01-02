import { useEffect, useState } from 'react'
import type { PdfPreview } from '../../../../../../model/recruit/pdfPreview.ts'

interface Options {
  preview: PdfPreview
  number: number
  width: number
  /** 스크롤하는 상자. */
  box: HTMLElement
  onFail: () => void
}

/** 보이거나 가까운 쪽만 그리고, 멀어지면 canvas의 메모리를 비운다. */
export function usePdfPage({ preview, number, width, box, onFail }: Options) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    if (!canvas) return
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: box,
      rootMargin: '100% 0px',
    })
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [canvas, box])

  useEffect(() => {
    if (!canvas || !near || width <= 0) return
    const drawing = preview.draw(number, canvas, width, window.devicePixelRatio)
    drawing.done.catch(onFail)
    return () => {
      drawing.cancel()
      canvas.width = canvas.height = 0
    }
  }, [canvas, near, preview, number, width, onFail])

  return setCanvas
}
