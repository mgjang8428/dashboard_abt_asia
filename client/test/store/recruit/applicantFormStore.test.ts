import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import type { ResumeExtract } from '../../../src/model/recruit/applicantApi.ts'
import { emptyApplicantForm } from '../../../src/model/recruit/applicantForm.ts'
import {
  createApplicantEditStore,
  createApplicantFormStore,
  selectReading,
} from '../../../src/store/recruit/applicantFormStore.ts'

const save = vi.fn<() => Promise<void>>()

const current = { ...emptyApplicantForm('2026-12-01'), name: '지원자A', desired_salary: '협의' }

function opened(name = '') {
  const store = createApplicantFormStore({ postingId: 'P-1', names: ['지원자A'], today: '2026-12-25', save })
  if (name) store.getState().change('name', name)
  return store
}

describe('applicantFormStore', () => {
  beforeEach(() => {
    save.mockReset().mockResolvedValue()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => vi.restoreAllMocks())

  it('지원일은 오늘로 시작하고, 저장에 성공하면 창을 닫는다', async () => {
    const store = opened('지원자B')
    expect(store.getState().form.applied_on).toBe('2026-12-25')

    await store.getState().submit()

    expect(save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ posting_id: 'P-1', name: '지원자B' }))
    expect(store.getState()).toMatchObject({ saving: false, done: true })
  })

  it('저장하는 동안에는 다시 보내지 않고 닫지 않는다', async () => {
    let finish!: () => void
    save.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)))
    const store = opened('지원자B')

    const first = store.getState().submit()
    await store.getState().submit()
    store.getState().requestClose()
    expect(store.getState()).toMatchObject({ saving: true, done: false, confirming: null })
    finish()
    await first

    expect(save).toHaveBeenCalledTimes(1)
  })

  it('실패하면 입력한 값을 두고 이유를 보여준다', async () => {
    save.mockRejectedValueOnce(new ApiError(400, 'CODE', '마감된 공고입니다'))
    const store = opened('지원자B')

    await store.getState().submit()

    expect(store.getState()).toMatchObject({ error: '마감된 공고입니다', saving: false, done: false })
    expect(store.getState().form.name).toBe('지원자B')
  })

  it('이름이 없으면 보내지 않는다', async () => {
    const store = opened()

    await store.getState().submit()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState().error).toBe('이름을 입력해 주세요')
  })

  it('같은 이름이 있으면 한 번 더 묻고, 취소하면 저장하지 않는다', async () => {
    const store = opened(' 지원자A ')

    await store.getState().submit()
    expect(store.getState().confirming).toBe('duplicate')
    store.getState().cancelConfirm()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState()).toMatchObject({ confirming: null, done: false })
  })

  it('같은 이름이어도 확인하면 저장한다', async () => {
    const store = opened('지원자A')

    await store.getState().submit()
    await store.getState().confirmDuplicate()

    expect(save).toHaveBeenCalledTimes(1)
    expect(store.getState().done).toBe(true)
  })

  it('입력한 내용이 없으면 바로 닫고, 있으면 한 번 더 묻는다', () => {
    const empty = opened()
    empty.getState().requestClose()
    expect(empty.getState().done).toBe(true)

    const store = opened('지원자B')
    store.getState().requestClose()
    expect(store.getState()).toMatchObject({ confirming: 'discard', done: false })
    store.getState().confirmDiscard()
    expect(store.getState().done).toBe(true)
  })

  it('수정 창은 바뀐 항목만 보내고 같은 이름은 묻지 않는다', async () => {
    const store = createApplicantEditStore(current, save)
    store.getState().change('name', '지원자B')

    await store.getState().submit()

    expect(save).toHaveBeenCalledExactlyOnceWith({ name: '지원자B' })
    expect(store.getState()).toMatchObject({ done: true, confirming: null })
  })

  it('수정 창에서 고친 것이 없으면 보내지 않고 닫는다', async () => {
    const store = createApplicantEditStore(current, save)
    store.getState().change('name', ' 지원자A ')

    await store.getState().submit()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState().done).toBe(true)
  })

  it('수정에 실패하면 입력한 값을 두고 이유를 보여주며, 닫으려 하면 한 번 더 묻는다', async () => {
    save.mockRejectedValueOnce(new ApiError(400, 'CODE', '다른 사람이 먼저 바꿨습니다'))
    const store = createApplicantEditStore(current, save)
    store.getState().change('desired_salary', '4500')

    await store.getState().submit()
    store.getState().requestClose()

    expect(store.getState()).toMatchObject({ error: '다른 사람이 먼저 바꿨습니다', done: false, confirming: 'discard' })
    expect(store.getState().form.desired_salary).toBe('4500')
  })
})

const extract = vi.fn<(file: string) => Promise<ResumeExtract>>()

const PDF = '%PDF-1.7 fake'
const pdf = (name = '비밀이름.pdf', content: string | Uint8Array<ArrayBuffer> = PDF) => new File([content], name)

function result(values: Partial<ResumeExtract> = {}): ResumeExtract {
  return { name: null, email: null, career_summary: null, desired_salary: null, invalid_fields: [], ...values }
}

const resume = result({ name: '이력서이름', career_summary: '이력서 경력', desired_salary: '4500' })
const portfolio = result({ name: '포폴이름', email: 'p@example.com', career_summary: '포폴 경력' })

const filled = { ...current, email: 'old@example.com', career_summary: '옛 경력' }

/** 나중에 끝내는 읽기. */
function deferred() {
  let resolve!: (value: ResumeExtract) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<ResumeExtract>((done, fail) => {
    resolve = done
    reject = fail
  })
  extract.mockReturnValueOnce(promise)
  return { resolve, reject }
}

const editing = () => createApplicantEditStore(filled, save, extract)
const registering = () =>
  createApplicantFormStore({ postingId: 'P-1', names: [], today: '2026-12-25', save, extract })

/** 읽는 함수를 부를 때까지 기다린다. */
const called = (times: number) => vi.waitFor(() => expect(extract).toHaveBeenCalledTimes(times))

describe('applicantFormStore 파일에서 채우기', () => {
  beforeEach(() => {
    save.mockReset().mockResolvedValue()
    extract.mockReset()
  })

  afterEach(() => vi.restoreAllMocks())

  it.each([
    ['등록', registering],
    ['수정', editing],
  ])('%s 창에서 찾은 칸은 값이 있어도 바꾸고 이전 값을 남기며, 찾지 못한 칸은 그대로다', async (_, create) => {
    extract.mockResolvedValue(resume)
    const store = create()
    store.getState().change('name', '적은이름')
    store.getState().change('email', 'typed@example.com')

    await store.getState().pickFile('resume', pdf())

    expect(store.getState().form).toMatchObject({ name: '이력서이름', desired_salary: '4500', email: 'typed@example.com' })
    expect(store.getState().marks.name).toStrictEqual({ source: 'resume', previous: '적은이름' })
    expect(store.getState().marks.email).toBeUndefined()
    expect(store.getState().files.resume).toStrictEqual({ name: '비밀이름.pdf', status: 'done' })
  })

  it('고친 칸의 표시는 지운다', async () => {
    extract.mockResolvedValue(resume)
    const store = editing()
    await store.getState().pickFile('resume', pdf())

    store.getState().change('name', '고친이름')

    expect(Object.keys(store.getState().marks)).toStrictEqual(['career_summary', 'desired_salary'])
  })

  it.each([['resume', 'portfolio'], ['portfolio', 'resume']] as const)(
    '%s, %s 순서로 읽어도 겹치는 값은 이력서의 값이다',
    async (first, second) => {
      const values = { resume, portfolio }
      extract.mockResolvedValueOnce(values[first]).mockResolvedValueOnce(values[second])
      const store = editing()

      await store.getState().pickFile(first, pdf())
      await store.getState().pickFile(second, pdf())

      expect(store.getState().form).toMatchObject({
        name: '이력서이름',
        career_summary: '이력서 경력',
        email: 'p@example.com',
        desired_salary: '4500',
      })
    },
  )

  it('파일을 빼면 고치지 않은 값은 남은 파일의 값이나 이전 값으로 돌아가고, 고친 값은 남는다', async () => {
    extract.mockResolvedValueOnce(resume).mockResolvedValueOnce(portfolio)
    const store = editing()
    await store.getState().pickFile('resume', pdf())
    await store.getState().pickFile('portfolio', pdf())
    store.getState().change('career_summary', '고친 경력')

    store.getState().removeFile('resume')

    expect(store.getState().form).toMatchObject({ name: '포폴이름', desired_salary: '협의', career_summary: '고친 경력' })
    store.getState().removeFile('portfolio')
    expect(store.getState().form).toMatchObject({ name: '지원자A', email: 'old@example.com', career_summary: '고친 경력' })
    expect(store.getState()).toMatchObject({ files: {}, results: {}, marks: {} })
  })

  it('다른 파일로 바꾸면 고른 때에 앞의 값을 되돌리고, 새 결과를 넣는다', async () => {
    extract.mockResolvedValueOnce(resume)
    const store = editing()
    await store.getState().pickFile('resume', pdf())
    store.getState().change('career_summary', '고친 경력')
    const next = deferred()

    const picking = store.getState().pickFile('resume', pdf('다른.pdf'))

    expect(store.getState().form).toMatchObject({ name: '지원자A', desired_salary: '협의', career_summary: '고친 경력' })
    expect(store.getState().marks).toStrictEqual({})
    await called(2)
    next.resolve(result({ email: 'new@example.com' }))
    await picking
    expect(store.getState().form).toMatchObject({ name: '지원자A', email: 'new@example.com', career_summary: '고친 경력' })
  })

  it.each([
    ['취소', (store: ReturnType<typeof editing>) => store.getState().removeFile('resume')],
    ['창 닫기', (store: ReturnType<typeof editing>) => store.getState().requestClose()],
  ])('%s 뒤에 온 결과와 실패는 버리고, 묻지 않고 닫는다', async (_, stop) => {
    for (const failing of [false, true]) {
      extract.mockReset()
      const late = deferred()
      const store = editing()
      const picking = store.getState().pickFile('resume', pdf())
      await called(1)

      stop(store)
      const stopped = store.getState().files
      if (failing) late.reject(new Error('늦음'))
      else late.resolve(resume)
      await picking

      expect(store.getState().form).toStrictEqual(filled)
      expect(store.getState().files).toBe(stopped)
      expect(store.getState().confirming).toBeNull()
    }
  })

  it('다른 파일을 고른 뒤 늦게 온 앞 파일의 결과는 반영하지 않는다', async () => {
    const first = deferred()
    const second = deferred()
    const store = editing()
    const firstPick = store.getState().pickFile('resume', pdf('첫째.pdf'))
    await called(1)
    const secondPick = store.getState().pickFile('resume', pdf('둘째.pdf'))
    await called(2)

    second.resolve(result({ name: '둘째' }))
    await secondPick
    first.resolve(resume)
    await firstPick

    expect(store.getState().form).toMatchObject({ name: '둘째', desired_salary: '협의' })
    expect(store.getState().files.resume).toStrictEqual({ name: '둘째.pdf', status: 'done' })
  })

  it('두 파일을 함께 읽고, 하나라도 읽는 동안에는 저장하지 않는다', async () => {
    const first = deferred()
    const second = deferred()
    const store = registering()
    store.getState().change('name', '지원자B')
    const picks = [store.getState().pickFile('resume', pdf()), store.getState().pickFile('portfolio', pdf())]
    await called(2)

    await store.getState().submit()
    first.resolve(resume)
    await picks[0]
    expect(selectReading(store.getState())).toBe(true)
    await store.getState().submit()
    expect(save).not.toHaveBeenCalled()

    second.resolve(portfolio)
    await picks[1]
    expect(selectReading(store.getState())).toBe(false)
    expect(save).not.toHaveBeenCalled()
    await store.getState().submit()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('수정 창은 읽은 값 가운데 처음과 달라진 항목만 보내고, 저장하는 동안에는 고르거나 뺄 수 없다', async () => {
    extract.mockResolvedValue(result({ name: '지원자A', desired_salary: '4500' }))
    let finish!: () => void
    save.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)))
    const store = editing()
    await store.getState().pickFile('resume', pdf())
    expect(save).not.toHaveBeenCalled()

    const saving = store.getState().submit()
    await store.getState().pickFile('portfolio', pdf())
    store.getState().removeFile('resume')
    finish()
    await saving

    expect(save).toHaveBeenCalledExactlyOnceWith({ desired_salary: '4500' })
    expect(extract).toHaveBeenCalledTimes(1)
    expect(Object.keys(store.getState().files)).toStrictEqual(['resume'])
  })

  it('바뀐 칸이 있으면 닫을 때 묻고, 읽은 값이 같아 바뀐 칸이 없으면 묻지 않는다', async () => {
    extract.mockResolvedValueOnce(resume).mockResolvedValueOnce(result({ name: '지원자A' }))
    const changed = editing()
    await changed.getState().pickFile('resume', pdf())
    changed.getState().requestClose()
    expect(changed.getState().confirming).toBe('discard')

    const same = editing()
    await same.getState().pickFile('resume', pdf())
    same.getState().requestClose()
    expect(same.getState()).toMatchObject({ confirming: null, done: true })
  })

  it('파일 이름 없이 base64만 보낸다', async () => {
    extract.mockResolvedValue(resume)

    await editing().getState().pickFile('resume', pdf())

    expect(extract).toHaveBeenCalledExactlyOnceWith(btoa(PDF))
  })

  it.each([
    ['확장자가 다름', pdf('a.txt'), 'PDF 파일만 읽을 수 있습니다'],
    ['내용이 PDF가 아님', pdf('a.pdf', 'hello'), 'PDF 파일만 읽을 수 있습니다'],
    ['20MB 초과', pdf('a.pdf', new Uint8Array(20 * 1024 * 1024 + 1)), '20MB 이하의 파일만 읽을 수 있습니다'],
  ])('%s: server로 보내지 않고 알린 뒤 직접 적어 저장할 수 있다', async (_, file, message) => {
    const store = editing()

    await store.getState().pickFile('resume', file)

    expect(extract).not.toHaveBeenCalled()
    expect(store.getState().files.resume).toMatchObject({ status: 'failed', error: message })
    expect(store.getState().form).toStrictEqual(filled)
    store.getState().change('name', '직접')
    await store.getState().submit()
    expect(save).toHaveBeenCalledExactlyOnceWith({ name: '직접' })
  })

  const unread = '파일을 읽지 못했습니다. 직접 적어 주세요'
  const unavailable = '이력서 읽기를 아직 쓸 수 없습니다. 직접 적어 주세요'

  it.each([
    ['400', () => extract.mockRejectedValue(new ApiError(400, 'CODE', unavailable)), unavailable],
    ['500', () => extract.mockRejectedValue(new ApiError(500, 'CODE', '서버 오류')), unread],
    ['통신 실패', () => extract.mockRejectedValue(new Error('비밀이름.pdf')), unread],
    ['값 없음', () => extract.mockResolvedValue(result()), '채울 값을 찾지 못했습니다. 직접 적어 주세요'],
  ])('%s: 안내하고 칸을 바꾸지 않으며 그 뒤 저장할 수 있다', async (_, arrange, message) => {
    arrange()
    const store = editing()

    await store.getState().pickFile('resume', pdf())

    expect(store.getState().files.resume).toMatchObject({ status: 'failed', error: message })
    expect(store.getState()).toMatchObject({ form: filled, marks: {} })
    store.getState().change('name', '직접')
    await store.getState().submit()
    expect(save).toHaveBeenCalledExactlyOnceWith({ name: '직접' })
  })

  it.each(['slice', 'arrayBuffer'] as const)('파일의 %s가 실패해도 읽지 못했다고 알린다', async (method) => {
    const file = pdf()
    vi.spyOn(file, method).mockImplementation(() => {
      throw new Error('읽기 실패')
    })
    const store = editing()

    await store.getState().pickFile('resume', file)

    expect(store.getState().files.resume).toMatchObject({ status: 'failed', error: unread })
    expect(extract).not.toHaveBeenCalled()
    expect(selectReading(store.getState())).toBe(false)
  })

  it('성공하거나 실패해도 console에 남기지 않는다', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    )
    extract.mockResolvedValueOnce(resume).mockRejectedValueOnce(new Error('비밀이름.pdf 이력서이름'))
    const store = editing()

    await store.getState().pickFile('resume', pdf())
    await store.getState().pickFile('portfolio', pdf())
    await store.getState().pickFile('portfolio', pdf('비밀이름.txt'))
    store.getState().removeFile('resume')

    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })
})
