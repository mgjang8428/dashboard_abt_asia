import type { PDFWorker } from 'pdfjs-dist/legacy/build/pdf.mjs'

/** 읽을 수 있는 파일 크기. */
export const MAX_PDF_SIZE = 20 * 1024 * 1024
/** 앞에서부터 읽는 쪽수. */
export const MAX_PDF_PAGES = 30
/** 공백을 뺀 글자가 이보다 적으면 스캔한 PDF로 본다. */
const MIN_TEXT_LENGTH = 30
/** worker가 준비되기를 기다리는 시간(ms). 넘으면 main thread로 읽는다. */
const WORKER_TIMEOUT = 10_000

export type PdfReadMode = 'worker' | 'main'
export type PdfFailure = 'NOT_PDF' | 'TOO_LARGE' | 'PASSWORD' | 'NO_TEXT' | 'FAILED'

/** 읽기 실패. 라이브러리의 에러에는 파일 내용이 섞일 수 있어 종류와 이름만 남긴다. */
export class PdfReadError extends Error {
  readonly kind: PdfFailure
  readonly errorName: string | null

  constructor(kind: PdfFailure, errorName: string | null = null) {
    super(kind)
    this.name = 'PdfReadError'
    this.kind = kind
    this.errorName = errorName
  }
}

/** 쪽 안의 글자 조각. 좌표는 PDF 좌표라 y가 클수록 위다. */
export interface PdfPiece {
  text: string
  x: number
  y: number
  width: number
  height: number
}

export interface PdfDocument {
  mode: PdfReadMode
  pageCount: number
  readPage: (page: number) => Promise<PdfPiece[]>
  close: () => Promise<void>
}

export type PdfOpener = (data: Uint8Array, forceMain: boolean) => Promise<PdfDocument>

export interface PdfText {
  mode: PdfReadMode
  pageCount: number
  /** 쪽수가 많아 앞부분만 읽었는지. */
  truncated: boolean
  lines: string[]
}

/** PDF에서 글자를 읽어 줄로 묶는다. 실패하면 PdfReadError를 던진다. */
export async function readPdfText(
  file: File,
  { forceMain = false, open = openWithPdfjs }: { forceMain?: boolean; open?: PdfOpener } = {},
): Promise<PdfText> {
  if (!file.name.toLowerCase().endsWith('.pdf')) throw new PdfReadError('NOT_PDF')
  if (file.size > MAX_PDF_SIZE) throw new PdfReadError('TOO_LARGE')

  let pdf: PdfDocument | null = null
  try {
    const data = new Uint8Array(await file.arrayBuffer())
    // PDF 표시는 파일 앞부분 1024바이트 안에 있어야 한다
    if (!new TextDecoder('latin1').decode(data.subarray(0, 1024)).includes('%PDF-')) {
      throw new PdfReadError('NOT_PDF')
    }

    pdf = await open(data, forceMain)
    const lines: string[] = []
    for (let page = 1; page <= Math.min(pdf.pageCount, MAX_PDF_PAGES); page++) {
      lines.push(...toLines(await pdf.readPage(page)))
    }
    if (lines.join('').replace(/\s/g, '').length < MIN_TEXT_LENGTH) throw new PdfReadError('NO_TEXT')

    return { mode: pdf.mode, pageCount: pdf.pageCount, truncated: pdf.pageCount > MAX_PDF_PAGES, lines }
  } catch (error) {
    if (error instanceof PdfReadError) throw error
    const errorName = error instanceof Error ? error.name : null
    throw new PdfReadError(errorName === 'PasswordException' ? 'PASSWORD' : 'FAILED', errorName)
  } finally {
    await pdf?.close()
  }
}

/** 같은 높이의 조각을 왼쪽부터 이어 위에서 아래 순서의 줄로 만든다. */
function toLines(pieces: PdfPiece[]): string[] {
  const rows: { y: number; pieces: PdfPiece[] }[] = []
  for (const piece of [...pieces].sort((a, b) => b.y - a.y)) {
    const row = rows.at(-1)
    if (row && row.y - piece.y <= piece.height / 2) row.pieces.push(piece)
    else rows.push({ y: piece.y, pieces: [piece] })
  }

  return rows
    .map((row) => {
      let line = ''
      let end: number | null = null
      for (const piece of row.pieces.sort((a, b) => a.x - b.x)) {
        if (end !== null && piece.x - end > piece.height / 4) line += ' '
        line += piece.text
        end = piece.x + piece.width
      }
      // Chrome이 만든 PDF는 띄어쓰기가 제어 문자로 읽힌다
      // eslint-disable-next-line no-control-regex
      return line.replace(/[\u0000-\u001f\s]+/g, ' ').trim().normalize('NFC')
    })
    .filter((line) => line !== '')
}

// PDF 규격에 미리 정해진 한국어 CMap과, 글자를 유니코드로 바꾸는 표.
// 글꼴을 넣지 않고 이 인코딩을 쓰는 PDF는 CMap이 없으면 글자가 하나도 읽히지 않는다.
const cMaps = import.meta.glob<string>(
  '/node_modules/pdfjs-dist/cmaps/{Adobe-Korea1-UCS2,KSC-EUC-H,KSC-EUC-V,KSCms-UHC-H,KSCms-UHC-V,KSCms-UHC-HW-H,KSCms-UHC-HW-V,KSCpc-EUC-H,UniKS-UCS2-H,UniKS-UCS2-V,UniKS-UTF16-H,UniKS-UTF16-V}.bcmap',
  { query: '?url&inline', import: 'default' },
)

/** pdf.js가 CMap을 받아 가는 곳. 주소에서 받지 않고 빌드에 넣은 것을 준다. */
class InlineCMapFactory {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const load = cMaps[`/node_modules/pdfjs-dist/cmaps/${filename}`]
    if (!load) throw new Error('지원하지 않는 CMap')
    const base64 = (await load()).split(',')[1]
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

/** pdf.js로 연다. 라이브러리는 처음 부를 때 불러온다. */
const openWithPdfjs: PdfOpener = async (data, forceMain) => {
  const [pdfjs, { default: workerSource }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?raw'),
  ])

  // 단일 HTML이라 worker 파일이 따로 없으므로 소스로 주소를 만든다
  const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }))
  let worker: Worker | null = null
  let pdfWorker: PDFWorker | undefined
  try {
    if (!forceMain) worker = await startWorker(url)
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

  const task = pdfjs.getDocument({
    data,
    worker: pdfWorker,
    // 경고에 파일 내용이 섞이지 않게 에러만 남긴다
    verbosity: 0,
    // 글자만 읽는다. 그리기, XFA, WebAssembly, 글꼴 불러오기를 끈다
    enableXfa: false,
    useWasm: false,
    disableFontFace: true,
    useSystemFonts: false,
    disableWorkerRendering: true,
    useWorkerFetch: false,
    BinaryDataFactory: InlineCMapFactory,
  })
  const close = async () => {
    await task.destroy()
    pdfWorker?.destroy()
    worker?.terminate()
  }

  try {
    const document = await task.promise
    return {
      mode: worker ? 'worker' : 'main',
      pageCount: document.numPages,
      readPage: async (number) => {
        const page = await document.getPage(number)
        const { items } = await page.getTextContent()
        return items.flatMap((item) =>
          'str' in item
            ? [{ text: item.str, x: item.transform[4], y: item.transform[5], width: item.width, height: item.height }]
            : [],
        )
      },
      close,
    }
  } catch (error) {
    await close()
    throw error
  }
}
