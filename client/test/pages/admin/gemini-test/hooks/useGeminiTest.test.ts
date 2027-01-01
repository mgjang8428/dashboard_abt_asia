import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../../../src/api/apiError.ts'
import { extractResume, type ResumeExtract } from '../../../../../src/model/recruit/applicantApi.ts'
import { createResumeReader } from '../../../../../src/pages/admin/gemini-test/hooks/useGeminiTest.ts'

vi.mock('../../../../../src/model/recruit/applicantApi.ts')

const extract = (name: string): ResumeExtract => ({
  name,
  email: null,
  career_summary: null,
  desired_salary: null,
  invalid_fields: [],
})

const file = () => new File(['%PDF-'], 'a.pdf')

describe('createResumeReader', () => {
  beforeEach(() => {
    vi.mocked(extractResume).mockReset()
  })

  it('base64를 보내고, 읽는 중과 결과를 알린다', async () => {
    vi.mocked(extractResume).mockResolvedValue(extract('지원자A'))
    const onChange = vi.fn()

    await createResumeReader(onChange)(file())

    expect(extractResume).toHaveBeenCalledExactlyOnceWith('JVBERi0=')
    expect(onChange.mock.calls).toEqual([
      [{ status: 'reading' }],
      [
        {
          status: 'done',
          result: extract('지원자A'),
          size: 5,
          base64Length: 8,
          convertMs: expect.any(Number),
          requestMs: expect.any(Number),
        },
      ],
    ])
  })

  it.each([
    [new ApiError(400, 'C', '한도 초과 (429)'), 400, '한도 초과 (429)'],
    [new Error('통신 실패'), null, '통신 실패'],
  ])('실패하면 status와 message를 알린다 (%s)', async (error, httpStatus, message) => {
    vi.mocked(extractResume).mockRejectedValue(error)
    const onChange = vi.fn()

    await createResumeReader(onChange)(file())

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'failed', httpStatus, message }))
  })

  it.each([
    ['성공', (finish: Finish) => finish.resolve(extract('앞 파일'))],
    ['실패', (finish: Finish) => finish.reject(new Error('앞 파일'))],
  ])('늦게 온 앞 요청의 결과(%s)는 버린다', async (_name, finishFirst) => {
    let first!: Finish
    vi.mocked(extractResume)
      .mockImplementationOnce(() => new Promise((resolve, reject) => (first = { resolve, reject })))
      .mockResolvedValue(extract('뒤 파일'))
    const onChange = vi.fn()
    const read = createResumeReader(onChange)

    const slow = read(file())
    await vi.waitFor(() => expect(extractResume).toHaveBeenCalledTimes(1))
    await read(file())
    finishFirst(first)
    await slow

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'done', result: extract('뒤 파일') }))
    expect(onChange).toHaveBeenCalledTimes(3)
  })
})

interface Finish {
  resolve: (result: ResumeExtract) => void
  reject: (error: Error) => void
}
