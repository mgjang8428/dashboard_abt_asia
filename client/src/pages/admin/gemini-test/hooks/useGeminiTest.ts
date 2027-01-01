// 임시: 명세 0012의 1단계 실험용. 실험이 끝나면 gemini-test 폴더를 지운다.
// 파일 이름, 읽은 값, base64는 console에 남기지 않는다.
import { useState } from 'react'
import { ApiError } from '../../../../api/apiError.ts'
import { extractResume, type ResumeExtract } from '../../../../model/recruit/applicantApi.ts'
import { toBase64 } from '../../../../model/recruit/resumeFile.ts'

/** 끝난 뒤에 보여줄 크기와 시간. 하지 못한 단계의 값은 null이다. */
export interface Measure {
  size: number
  base64Length: number | null
  convertMs: number | null
  requestMs: number | null
}

export type GeminiTestState =
  | { status: 'idle' }
  | { status: 'reading' }
  | ({ status: 'done'; result: ResumeExtract } & Measure)
  | ({ status: 'failed'; httpStatus: number | null; message: string } & Measure)

/** 파일을 보내 읽는 함수를 만든다. 늦게 온 앞 요청의 결과는 버린다. */
export function createResumeReader(onChange: (state: GeminiTestState) => void) {
  let latest = 0

  return async function read(file: File) {
    const request = ++latest
    const measure: Measure = { size: file.size, base64Length: null, convertMs: null, requestMs: null }
    let sentAt: number | null = null
    onChange({ status: 'reading' })
    try {
      const startedAt = performance.now()
      const base64 = await toBase64(file)
      // 변환하는 사이에 다른 파일을 골랐으면 보내지 않는다
      if (request !== latest) return
      measure.base64Length = base64.length
      sentAt = performance.now()
      measure.convertMs = sentAt - startedAt
      const result = await extractResume(base64)
      if (request !== latest) return
      measure.requestMs = performance.now() - sentAt
      onChange({ status: 'done', result, ...measure })
    } catch (error) {
      if (request !== latest) return
      if (sentAt !== null) measure.requestMs = performance.now() - sentAt
      onChange({
        status: 'failed',
        httpStatus: error instanceof ApiError ? error.status : null,
        message: error instanceof Error ? error.message : String(error),
        ...measure,
      })
    }
  }
}

export function useGeminiTest() {
  const [state, setState] = useState<GeminiTestState>({ status: 'idle' })
  const [read] = useState(() => createResumeReader(setState))

  return { state, read }
}
