import type { PDFDocumentProxy, PDFPageProxy, PDFWorker } from 'pdfjs-dist/legacy/build/pdf.mjs'

/** 앞에서부터 보여주는 쪽수. */
export const MAX_PREVIEW_PAGES = 30
/** 화면 배율을 반영하는 상한. */
const MAX_PIXEL_RATIO = 2
/** 한 쪽의 canvas 화소 상한. 넘으면 덜 선명하게 그린다. */
const MAX_CANVAS_PIXELS = 4_000_000
/** worker가 준비되기를 기다리는 시간(ms). 넘으면 main thread로 그린다. */
const WORKER_TIMEOUT = 10_000

export type PreviewFailure = 'password' | 'failed'

export interface PageSize {
  width: number
  height: number
}

/** 쪽 하나를 그리는 일. done은 다 그렸거나 취소하면 끝나고, 그리지 못하면 거부된다. */
export interface PageDraw {
  done: Promise<void>
  cancel: () => void
}

export interface PdfSource {
  pageCount: number
  pageSize: (number: number) => Promise<PageSize>
  /** 쪽을 canvas에 너비(px)만큼 크게 그린다. */
  draw: (number: number, canvas: HTMLCanvasElement, width: number, pixelRatio: number) => PageDraw
  close: () => Promise<void>
}

/** PDF를 연다. signal을 그만두면 여는 중이든 연 뒤든 스스로 닫아야 한다. */
export type PdfOpener = (data: Uint8Array, signal: AbortSignal) => Promise<PdfSource>

export interface PdfPreview {
  /** 보여주는 쪽의 크기. */
  pages: PageSize[]
  /** 쪽수가 많아 앞부분만 보여주는지. */
  truncated: boolean
  draw: PdfSource['draw']
}

/** 라이브러리의 에러에는 파일 내용이 섞일 수 있어 종류만 남긴다. */
export function toPreviewFailure(error: unknown): PreviewFailure {
  return error instanceof Error && error.name === 'PasswordException' ? 'password' : 'failed'
}

/** 쪽의 너비를 화면의 너비에 맞추는 배율. canvas가 너무 커지지 않게 줄인다. */
export function toCanvasScale(page: PageSize, width: number, pixelRatio: number): number {
  const scale = (width / page.width) * Math.min(pixelRatio || 1, MAX_PIXEL_RATIO)
  const pixels = page.width * scale * page.height * scale
  return pixels > MAX_CANVAS_PIXELS ? scale * Math.sqrt(MAX_CANVAS_PIXELS / pixels) : scale
}

/**
 * 미리보기를 연다. 다 쓰면 signal을 그만둔다. 여는 중이면 열기를 멈추고,
 * 연 뒤면 opener가 닫으므로 부른 쪽은 따로 닫지 않는다.
 */
export async function openPdfPreview(
  file: Blob,
  signal: AbortSignal,
  open: PdfOpener = openWithPdfjs,
): Promise<PdfPreview> {
  const data = new Uint8Array(await file.arrayBuffer())
  signal.throwIfAborted()
  const source = await open(data, signal)
  try {
    const pages: PageSize[] = []
    for (let number = 1; number <= Math.min(source.pageCount, MAX_PREVIEW_PAGES); number++) {
      signal.throwIfAborted()
      pages.push(await source.pageSize(number))
    }
    signal.throwIfAborted()
    return { pages, truncated: source.pageCount > MAX_PREVIEW_PAGES, draw: source.draw }
  } catch (error) {
    await source.close()
    throw error
  }
}

// 글꼴을 넣지 않은 한글 PDF에 쓰는 CMap과, 흑백 스캔(CCITT, JBIG2)을 푸는 WebAssembly.
// 단일 HTML이라 주소에서 받지 않고 빌드에 넣는다
const binaries = import.meta.glob<string>(
  [
    '/node_modules/pdfjs-dist/cmaps/{Adobe-Korea1-UCS2,KSC-EUC-H,KSC-EUC-V,KSCms-UHC-H,KSCms-UHC-V,KSCms-UHC-HW-H,KSCms-UHC-HW-V,KSCpc-EUC-H,UniKS-UCS2-H,UniKS-UCS2-V,UniKS-UTF16-H,UniKS-UTF16-V}.bcmap',
    '/node_modules/pdfjs-dist/wasm/jbig2.wasm',
  ],
  { query: '?url&inline', import: 'default' },
)

/** pdf.js가 CMap과 WebAssembly를 받아 가는 곳. 빌드에 넣은 것만 준다. */
class InlineBinaryFactory {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const path = Object.keys(binaries).find((key) => key.endsWith(`/${filename}`))
    if (!path) throw new Error('지원하지 않는 파일')
    const base64 = (await binaries[path]()).split(',')[1]
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
  }
}

/** 만든 worker가 준비되면 돌려준다. 만들 수 없거나 실행되지 않으면 null. */
function startWorker(url: string): Promise<Worker | null> {
  let worker: Worker
  try {
    worker = new Worker(url, { type: 'module' })
  } catch {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    const finish = (ready: boolean) => {
      clearTimeout(timer)
      worker.onmessage = null
      worker.onerror = null
      if (!ready) worker.terminate()
      resolve(ready ? worker : null)
    }
    const timer = setTimeout(() => finish(false), WORKER_TIMEOUT)
    // worker는 준비되면 먼저 메시지를 보낸다
    worker.onmessage = () => finish(true)
    worker.onerror = () => finish(false)
  })
}

type Pdfjs = typeof import('pdfjs-dist/legacy/build/pdf.mjs')

/** pdf.js가 쓸 worker를 만든다. pdfWorker가 없으면 main thread에서 그린다. stop으로 끈다. */
async function createPdfWorker(pdfjs: Pdfjs, workerSource: string) {
  // 단일 HTML이라 worker 파일이 따로 없으므로 소스로 주소를 만든다
  const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }))
  let worker: Worker | null = null
  let pdfWorker: PDFWorker | undefined
  try {
    worker = await startWorker(url)
    if (worker) {
      pdfWorker = new pdfjs.PDFWorker({ port: worker as unknown as null, verbosity: 0 })
    } else {
      // pdf.js는 이 전역 값이 있으면 main thread에서 읽는다
      const scope = globalThis as { pdfjsWorker?: unknown }
      scope.pdfjsWorker ??= await import(/* @vite-ignore */ url)
    }
  } finally {
    URL.revokeObjectURL(url)
  }
  const stop = () => {
    pdfWorker?.destroy()
    worker?.terminate()
  }
  return { pdfWorker, stop }
}

/** 쪽 하나를 그린다. 취소하면 그 쪽에서 풀어 둔 그림도 비운다. */
function drawPage(
  pdf: PDFDocumentProxy,
  number: number,
  canvas: HTMLCanvasElement,
  width: number,
  pixelRatio: number,
): PageDraw {
  let cancelled = false
  let page: PDFPageProxy | null = null
  let cancelRender: (() => void) | null = null
  const done = (async () => {
    page = await pdf.getPage(number)
    if (cancelled) return
    const scale = toCanvasScale(page.getViewport({ scale: 1 }), width, pixelRatio)
    const viewport = page.getViewport({ scale })
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    const render = page.render({ canvas, viewport })
    cancelRender = () => render.cancel()
    await render.promise
  })().catch((error: unknown) => {
    if (!cancelled) throw error
  })
  const cancel = () => {
    cancelled = true
    cancelRender?.()
    page?.cleanup()
  }
  return { done, cancel }
}

/** pdf.js로 연다. 라이브러리는 처음 부를 때 불러온다. */
const openWithPdfjs: PdfOpener = async (data, signal) => {
  const [pdfjs, { default: workerSource }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?raw'),
  ])
  const { pdfWorker, stop } = await createPdfWorker(pdfjs, workerSource)
  if (signal.aborted) {
    stop()
    signal.throwIfAborted()
  }

  const task = pdfjs.getDocument({
    data,
    worker: pdfWorker,
    // 경고에 파일 내용이 섞이지 않게 에러만 남긴다
    verbosity: 0,
    enableXfa: false,
    // GAS에서는 FontFace가 막힐 수 있어 글자를 선으로 그린다.
    // 글꼴이 안 든 PDF는 canvas가 시스템 글꼴로 적는다
    disableFontFace: true,
    useSystemFonts: false,
    disableWorkerRendering: true,
    useWorkerFetch: false,
    BinaryDataFactory: InlineBinaryFactory,
  })

  let closed: Promise<void> | null = null
  // 닫다가 실패해도 worker는 끈다
  const close = () => (closed ??= task.destroy().finally(stop).catch(() => {}))
  // 여는 중에 그만두면 여기서 닫아야 기다리던 것이 끝난다
  signal.addEventListener('abort', () => void close(), { once: true })

  try {
    const pdf = await task.promise
    return {
      pageCount: pdf.numPages,
      pageSize: async (number) => {
        const { width, height } = (await pdf.getPage(number)).getViewport({ scale: 1 })
        return { width, height }
      },
      draw: (number, canvas, width, pixelRatio) => drawPage(pdf, number, canvas, width, pixelRatio),
      close,
    }
  } catch (error) {
    await close()
    throw error
  }
}
