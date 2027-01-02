import { describe, expect, it, vi } from 'vitest'
import {
  openPdfPreview,
  toCanvasScale,
  toPreviewFailure,
  type PdfOpener,
} from '../../../src/model/recruit/pdfPreview.ts'

const pdfjs = vi.hoisted(() => ({ destroy: vi.fn(async () => {}), workerDestroy: vi.fn() }))
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
  PDFWorker: class {
    destroy = pdfjs.workerDestroy
  },
  getDocument: () => ({ promise: Promise.resolve({ numPages: 0 }), destroy: pdfjs.destroy }),
}))
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?raw', () => ({ default: '' }))

const file = new Blob(['%PDF-1.4'])

function fake(pageCount: number) {
  const close = vi.fn(async () => {})
  const pageSize = vi.fn(async () => ({ width: 600, height: 800 }))
  const open: PdfOpener = async () => ({ pageCount, pageSize, draw: vi.fn(), close })
  return { open, close, pageSize }
}

describe('openPdfPreview', () => {
  it.each([
    [3, 3, false],
    [30, 30, false],
    [31, 30, true],
  ])('%i쪽이면 %i쪽을 보여준다', async (count, shown, truncated) => {
    const preview = await openPdfPreview(file, new AbortController().signal, fake(count).open)

    expect(preview.pages).toHaveLength(shown)
    expect(preview.truncated).toBe(truncated)
  })

  it('쪽을 읽다가 그만두면 닫는다', async () => {
    const controller = new AbortController()
    const { open, close, pageSize } = fake(5)
    pageSize.mockImplementationOnce(async () => {
      controller.abort()
      return { width: 1, height: 1 }
    })

    await expect(openPdfPreview(file, controller.signal, open)).rejects.toThrow()
    expect(close).toHaveBeenCalled()
  })

  it('열기 전에 그만두면 열지 않는다', async () => {
    const open = vi.fn()

    await expect(openPdfPreview(file, AbortSignal.abort(), open)).rejects.toThrow()
    expect(open).not.toHaveBeenCalled()
  })
})

describe('toPreviewFailure', () => {
  it('암호가 걸린 파일을 나눈다', () => {
    const password = Object.assign(new Error('x'), { name: 'PasswordException' })

    expect(toPreviewFailure(password)).toBe('password')
    expect(toPreviewFailure(new Error('x'))).toBe('failed')
  })
})

describe('toCanvasScale', () => {
  const page = { width: 600, height: 800 }

  it('상자의 너비에 화면 배율을 곱하되 2배까지만 반영한다', () => {
    expect(toCanvasScale(page, 300, 1)).toBe(0.5)
    expect(toCanvasScale(page, 300, 3)).toBe(1)
  })

  it('canvas의 화소가 상한을 넘지 않게 줄인다', () => {
    const scale = toCanvasScale(page, 3000, 2)

    expect(page.width * scale * page.height * scale).toBeCloseTo(4_000_000)
  })
})

describe('openPdfPreview의 pdf.js', () => {
  it('연 뒤에 그만두면 PDF와 worker를 닫는다', async () => {
    const terminate = vi.fn()
    vi.stubGlobal('Worker', class {
      terminate = terminate
      onerror = null
      set onmessage(ready: (() => void) | null) {
        if (ready) queueMicrotask(ready)
      }
    })
    const controller = new AbortController()
    await openPdfPreview(file, controller.signal)
    expect(pdfjs.destroy).not.toHaveBeenCalled()

    controller.abort()

    await vi.waitFor(() => expect(terminate).toHaveBeenCalled())
    expect(pdfjs.destroy).toHaveBeenCalledTimes(1)
    expect(pdfjs.workerDestroy).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
