// 임시: 명세 0012의 1단계 실험용. 실험이 끝나면 pdf-test 폴더를 지운다.
import { useRef, useState } from 'react'
import { PdfReadError, readPdfText, type PdfText } from '../../../../model/recruit/pdfText.ts'

export type PdfTestState =
  | { status: 'idle' }
  | { status: 'reading'; size: number }
  | { status: 'done'; size: number; elapsed: number; result: PdfText }
  | { status: 'failed'; size: number; elapsed: number; kind: string; errorName: string | null }

export function usePdfTest() {
  const [state, setState] = useState<PdfTestState>({ status: 'idle' })
  const [forceMain, setForceMain] = useState(false)
  // 늦게 끝난 앞 파일의 결과를 버린다
  const latest = useRef(0)

  async function read(file: File) {
    const request = ++latest.current
    const started = performance.now()
    const size = file.size
    setState({ status: 'reading', size })
    try {
      const result = await readPdfText(file, { forceMain })
      if (request !== latest.current) return
      setState({ status: 'done', size, elapsed: performance.now() - started, result })
    } catch (error) {
      if (request !== latest.current) return
      const { kind, errorName } = error instanceof PdfReadError ? error : new PdfReadError('FAILED')
      setState({ status: 'failed', size, elapsed: performance.now() - started, kind, errorName })
    }
  }

  return { state, forceMain, setForceMain, read }
}
