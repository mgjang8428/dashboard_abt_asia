import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import type { AiProvider, AiSetting } from '../../../src/model/aiProvider.ts'
import type { ResumeExtract } from '../../../src/model/recruit/applicantApi.ts'
import { emptyApplicantForm } from '../../../src/model/recruit/applicantForm.ts'
import {
  createApplicantEditStore,
  createApplicantFormStore,
  selectReading,
} from '../../../src/store/recruit/applicantFormStore.ts'

const save = vi.fn<() => Promise<void>>()

const current = { ...emptyApplicantForm('2026-12-01'), name: '지원자A', email: 'a@example.com', phone: '010-0000-0000', desired_salary: '협의' }

function opened(name = '') {
  const store = createApplicantFormStore({ postingId: 'P-1', names: ['지원자A'], today: '2026-12-25', save })
  store.getState().change('email', 'b@example.com')
  store.getState().change('phone', '010-1111-1111')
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

  it('등록 창에서 이메일이나 전화번호가 비면 보내지 않는다', async () => {
    for (const [field, message] of [['email', '이메일을 입력해 주세요'], ['phone', '전화번호를 입력해 주세요']] as const) {
      const store = opened('지원자B')
      store.getState().change(field, ' ')

      await store.getState().submit()

      expect(store.getState().error).toBe(message)
    }
    expect(save).not.toHaveBeenCalled()
  })

  it('연락처가 빈 지원자의 이름만 고치면 보내지 않고, 고친 것이 없으면 묻지 않고 닫는다', async () => {
    const blank = { ...current, email: '', phone: '' }
    const store = createApplicantEditStore({ initial: blank, skills: [], save })
    store.getState().change('name', '지원자B')

    await store.getState().submit()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState()).toMatchObject({ error: '이메일을 입력해 주세요', done: false })

    const untouched = createApplicantEditStore({ initial: blank, skills: [], save })
    untouched.getState().requestClose()
    expect(untouched.getState()).toMatchObject({ done: true, confirming: null })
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
    const empty = createApplicantFormStore({ postingId: 'P-1', names: [], today: '2026-12-25', save })
    empty.getState().requestClose()
    expect(empty.getState().done).toBe(true)

    const store = opened('지원자B')
    store.getState().requestClose()
    expect(store.getState()).toMatchObject({ confirming: 'discard', done: false })
    store.getState().confirmDiscard()
    expect(store.getState().done).toBe(true)
  })

  it('수정 창은 바뀐 항목만 보내고 같은 이름은 묻지 않는다', async () => {
    const store = createApplicantEditStore({ initial: current, skills: [], save })
    store.getState().change('name', '지원자B')

    await store.getState().submit()

    expect(save).toHaveBeenCalledExactlyOnceWith({ name: '지원자B' })
    expect(store.getState()).toMatchObject({ done: true, confirming: null })
  })

  it('수정 창에서 고친 것이 없으면 보내지 않고 닫는다', async () => {
    const store = createApplicantEditStore({ initial: current, skills: [], save })
    store.getState().change('name', ' 지원자A ')

    await store.getState().submit()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState().done).toBe(true)
  })

  it('수정에 실패하면 입력한 값을 두고 이유를 보여주며, 닫으려 하면 한 번 더 묻는다', async () => {
    save.mockRejectedValueOnce(new ApiError(400, 'CODE', '다른 사람이 먼저 바꿨습니다'))
    const store = createApplicantEditStore({ initial: current, skills: [], save })
    store.getState().change('desired_salary', '4500')

    await store.getState().submit()
    store.getState().requestClose()

    expect(store.getState()).toMatchObject({ error: '다른 사람이 먼저 바꿨습니다', done: false, confirming: 'discard' })
    expect(store.getState().form.desired_salary).toBe('4500')
  })
})

const extract = vi.fn<(file: string, provider: AiProvider) => Promise<ResumeExtract>>()
const loadSetting = vi.fn<() => Promise<AiSetting>>()

const aiSetting = (values: Partial<AiSetting> = {}): AiSetting => ({
  enabled: true,
  provider: 'gemini',
  available: ['gemini', 'claude'],
  ...values,
})

const PDF = '%PDF-1.7 fake'
const pdf = (name = '비밀이름.pdf', content: string | Uint8Array<ArrayBuffer> = PDF) => new File([content], name)

function result(values: Partial<ResumeExtract> = {}): ResumeExtract {
  return { name: null, email: null, career_summary: null, desired_salary: null, invalid_fields: [], provider: 'gemini', ...values }
}

const resume = result({ name: '이력서이름', career_summary: '이력서 경력', desired_salary: '4500' })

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

const closedEdit = () => createApplicantEditStore({ initial: filled, skills: [], save, extract, loadSetting })
const closedRegister = () =>
  createApplicantFormStore({ postingId: 'P-1', names: [], today: '2026-12-25', save, extract, loadSetting })

/** 창을 열어 지금 AI까지 불러온 store. */
async function opening(store: ReturnType<typeof closedEdit> | ReturnType<typeof closedRegister>) {
  await store.getState().loadAi()
  return store as ReturnType<typeof closedEdit>
}

const editing = () => opening(closedEdit())
const registering = () => opening(closedRegister())

/** 읽는 함수를 부를 때까지 기다린다. */
const called = (times: number) => vi.waitFor(() => expect(extract).toHaveBeenCalledTimes(times))

describe('applicantFormStore 파일에서 채우기', () => {
  beforeEach(() => {
    save.mockReset().mockResolvedValue()
    extract.mockReset()
    loadSetting.mockReset().mockResolvedValue(aiSetting())
  })

  afterEach(() => vi.restoreAllMocks())

  it.each([
    ['등록', registering],
    ['수정', editing],
  ])('%s 창에서 찾은 칸은 값이 있어도 바꾸고 이전 값을 남기며, 찾지 못한 칸은 그대로다', async (_, create) => {
    extract.mockResolvedValue(resume)
    const store = await create()
    store.getState().change('name', '적은이름')
    store.getState().change('email', 'typed@example.com')

    await store.getState().pickFile(pdf())

    expect(store.getState().form).toMatchObject({ name: '이력서이름', desired_salary: '4500', email: 'typed@example.com' })
    expect(store.getState().marks.name).toStrictEqual({ previous: '적은이름' })
    expect(store.getState().marks.email).toBeUndefined()
    expect(store.getState().file).toStrictEqual({ name: '비밀이름.pdf', provider: 'gemini', status: 'done' })
  })

  it('고친 칸의 표시는 지운다', async () => {
    extract.mockResolvedValue(resume)
    const store = await editing()
    await store.getState().pickFile(pdf())

    store.getState().change('name', '고친이름')

    expect(Object.keys(store.getState().marks)).toStrictEqual(['career_summary', 'desired_salary'])
  })

  it('파일을 빼면 고치지 않은 값은 이전 값으로 돌아가고, 고친 값은 남는다', async () => {
    extract.mockResolvedValue(resume)
    const store = await editing()
    await store.getState().pickFile(pdf())
    store.getState().change('career_summary', '고친 경력')

    store.getState().removeFile()

    expect(store.getState().form).toStrictEqual({ ...filled, career_summary: '고친 경력' })
    expect(store.getState()).toMatchObject({ file: null, result: null, marks: {} })
  })

  it('다른 파일로 바꾸면 고른 때에 앞의 값을 되돌리고, 새 결과를 넣는다', async () => {
    extract.mockResolvedValueOnce(resume)
    const store = await editing()
    await store.getState().pickFile(pdf())
    store.getState().change('career_summary', '고친 경력')
    const next = deferred()

    const picking = store.getState().pickFile(pdf('다른.pdf'))

    expect(store.getState().form).toMatchObject({ name: '지원자A', desired_salary: '협의', career_summary: '고친 경력' })
    expect(store.getState().marks).toStrictEqual({})
    await called(2)
    next.resolve(result({ email: 'new@example.com' }))
    await picking
    expect(store.getState().form).toMatchObject({ name: '지원자A', email: 'new@example.com', career_summary: '고친 경력' })
  })

  it.each([
    ['취소', (store: ReturnType<typeof closedEdit>) => store.getState().removeFile()],
    ['창 닫기', (store: ReturnType<typeof closedEdit>) => store.getState().requestClose()],
  ])('%s 뒤에 온 결과와 실패는 버리고, 묻지 않고 닫는다', async (_, stop) => {
    for (const failing of [false, true]) {
      extract.mockReset()
      const late = deferred()
      const store = await editing()
      const picking = store.getState().pickFile(pdf())
      await called(1)

      stop(store)
      const stopped = store.getState().file
      if (failing) late.reject(new Error('늦음'))
      else late.resolve(resume)
      await picking

      expect(store.getState().form).toStrictEqual(filled)
      expect(store.getState().file).toBe(stopped)
      expect(store.getState().confirming).toBeNull()
    }
  })

  it('다른 파일을 고른 뒤 늦게 온 앞 파일의 결과는 반영하지 않는다', async () => {
    const first = deferred()
    const second = deferred()
    const store = await editing()
    const firstPick = store.getState().pickFile(pdf('첫째.pdf'))
    await called(1)
    const secondPick = store.getState().pickFile(pdf('둘째.pdf'))
    await called(2)

    second.resolve(result({ name: '둘째' }))
    await secondPick
    first.resolve(resume)
    await firstPick

    expect(store.getState().form).toMatchObject({ name: '둘째', desired_salary: '협의' })
    expect(store.getState().file).toStrictEqual({ name: '둘째.pdf', provider: 'gemini', status: 'done' })
  })

  it('읽는 동안에는 저장하지 않는다', async () => {
    const pending = deferred()
    const store = await registering()
    store.getState().change('name', '지원자B')
    store.getState().change('email', 'b@example.com')
    store.getState().change('phone', '010-0000-0000')
    const picking = store.getState().pickFile(pdf())
    await called(1)

    expect(selectReading(store.getState())).toBe(true)
    await store.getState().submit()
    expect(save).not.toHaveBeenCalled()

    pending.resolve(resume)
    await picking
    expect(selectReading(store.getState())).toBe(false)
    expect(save).not.toHaveBeenCalled()
    await store.getState().submit()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('수정 창은 읽은 값 가운데 처음과 달라진 항목만 보내고, 저장하는 동안에는 고르거나 뺄 수 없다', async () => {
    extract.mockResolvedValue(result({ name: '지원자A', desired_salary: '4500' }))
    let finish!: () => void
    save.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)))
    const store = await editing()
    await store.getState().pickFile(pdf())
    expect(save).not.toHaveBeenCalled()

    const saving = store.getState().submit()
    await store.getState().pickFile(pdf())
    store.getState().removeFile()
    finish()
    await saving

    expect(save).toHaveBeenCalledExactlyOnceWith({ desired_salary: '4500' })
    expect(extract).toHaveBeenCalledTimes(1)
    expect(store.getState().file).toStrictEqual({ name: '비밀이름.pdf', provider: 'gemini', status: 'done' })
  })

  it('바뀐 칸이 있으면 닫을 때 묻고, 읽은 값이 같아 바뀐 칸이 없으면 묻지 않는다', async () => {
    extract.mockResolvedValueOnce(resume).mockResolvedValueOnce(result({ name: '지원자A' }))
    const changed = await editing()
    await changed.getState().pickFile(pdf())
    changed.getState().requestClose()
    expect(changed.getState().confirming).toBe('discard')

    const same = await editing()
    await same.getState().pickFile(pdf())
    same.getState().requestClose()
    expect(same.getState()).toMatchObject({ confirming: null, done: true })
  })

  it('파일 이름 없이 base64와 화면에 보인 AI만 보낸다', async () => {
    extract.mockResolvedValue(resume)

    await (await editing()).getState().pickFile(pdf())

    expect(extract).toHaveBeenCalledExactlyOnceWith(btoa(PDF), 'gemini')
  })

  it.each([
    ['확장자가 다름', pdf('a.txt'), 'PDF 파일만 읽을 수 있습니다'],
    ['내용이 PDF가 아님', pdf('a.pdf', 'hello'), 'PDF 파일만 읽을 수 있습니다'],
    ['20MB 초과', pdf('a.pdf', new Uint8Array(20 * 1024 * 1024 + 1)), '20MB 이하의 파일만 읽을 수 있습니다'],
  ])('%s: server로 보내지 않고 알린 뒤 직접 적어 저장할 수 있다', async (_, file, message) => {
    const store = await editing()

    await store.getState().pickFile(file)

    expect(extract).not.toHaveBeenCalled()
    expect(store.getState().file).toMatchObject({ status: 'failed', error: message })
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
    const store = await editing()

    await store.getState().pickFile(pdf())

    expect(store.getState().file).toMatchObject({ status: 'failed', error: message })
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
    const store = await editing()

    await store.getState().pickFile(file)

    expect(store.getState().file).toMatchObject({ status: 'failed', error: unread })
    expect(extract).not.toHaveBeenCalled()
    expect(selectReading(store.getState())).toBe(false)
  })

  it('성공하거나 실패해도 console에 남기지 않는다', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    )
    extract.mockResolvedValueOnce(resume).mockRejectedValueOnce(new Error('비밀이름.pdf 이력서이름'))
    const store = await editing()

    await store.getState().pickFile(pdf())
    await store.getState().pickFile(pdf())
    await store.getState().pickFile(pdf('비밀이름.txt'))
    store.getState().removeFile()

    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })
})

/** 나중에 끝내는 AI 불러오기. */
function deferredSetting() {
  let resolve!: (value: AiSetting) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<AiSetting>((done, fail) => {
    resolve = done
    reject = fail
  })
  loadSetting.mockReturnValueOnce(promise)
  return { resolve, reject }
}

describe('applicantFormStore 지금 AI', () => {
  beforeEach(() => {
    save.mockReset().mockResolvedValue()
    extract.mockReset().mockResolvedValue(resume)
    loadSetting.mockReset().mockResolvedValue(aiSetting())
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => vi.restoreAllMocks())

  /** 파일을 고를 수 없고, 직접 적어 저장할 수 있다. */
  async function expectTypingOnly(store: ReturnType<typeof closedEdit>) {
    await store.getState().pickFile(pdf())
    expect(extract).not.toHaveBeenCalled()
    expect(store.getState().file).toBeNull()
    store.getState().change('name', '직접')
    await store.getState().submit()
    expect(save).toHaveBeenCalledExactlyOnceWith({ name: '직접' })
  }

  it('확인하는 동안에는 파일을 고를 수 없고 직접 적어 저장할 수 있다', async () => {
    deferredSetting()
    const store = closedEdit()
    void store.getState().loadAi()

    expect(store.getState().ai).toStrictEqual({ status: 'checking' })
    await expectTypingOnly(store)
  })

  it('확인하지 못하면 파일을 고를 수 없고 직접 적어 저장할 수 있다', async () => {
    loadSetting.mockRejectedValue(new ApiError(500, 'CODE', '서버 오류'))
    const store = await editing()

    expect(store.getState().ai).toStrictEqual({ status: 'failed' })
    await expectTypingOnly(store)
  })

  it('다시 시도해 불러오면 파일을 읽는다', async () => {
    loadSetting.mockRejectedValueOnce(new Error('통신 실패'))
    const store = await editing()

    await store.getState().loadAi()
    await store.getState().pickFile(pdf())

    expect(store.getState().ai).toStrictEqual({ status: 'on', provider: 'gemini' })
    expect(store.getState().file).toMatchObject({ status: 'done' })
  })

  it.each([
    ['스위치가 꺼짐', { enabled: false }],
    ['고른 AI가 없음', { provider: null }],
    ['키가 모두 없음', { available: [] }],
    ['고른 AI의 키만 없음', { available: ['claude' as const] }],
  ])('%s: 꺼짐이고 직접 적어 저장할 수 있다', async (_, values) => {
    loadSetting.mockResolvedValue(aiSetting(values))
    const store = await editing()

    expect(store.getState().ai).toStrictEqual({ status: 'off' })
    await expectTypingOnly(store)
  })

  it('화면에 보인 AI를 보내고, 읽은 뒤에는 응답의 AI를 남긴다', async () => {
    loadSetting.mockResolvedValue(aiSetting({ provider: 'claude' }))
    const pending = deferred()
    const store = await editing()

    const picking = store.getState().pickFile(pdf())
    expect(store.getState().file).toMatchObject({ provider: 'claude', status: 'reading' })
    await called(1)
    pending.resolve(result({ name: '읽은이름', provider: 'gemini' }))
    await picking

    expect(extract).toHaveBeenCalledExactlyOnceWith(btoa(PDF), 'claude')
    expect(store.getState().file).toMatchObject({ provider: 'gemini', status: 'done' })
    expect(store.getState().result?.provider).toBe('gemini')
  })

  it('400이면 안내와 입력한 값을 두고 AI를 다시 불러와, 새 AI로 다시 고를 수 있다', async () => {
    const changed = '사용하는 AI가 바뀌었습니다. AI 이름을 확인하고 파일을 다시 골라 주세요'
    extract.mockRejectedValueOnce(new ApiError(400, 'CODE', changed))
    const store = await editing()
    store.getState().change('name', '적은이름')
    loadSetting.mockResolvedValue(aiSetting({ provider: 'claude' }))

    await store.getState().pickFile(pdf())

    expect(loadSetting).toHaveBeenCalledTimes(2)
    expect(store.getState().ai).toStrictEqual({ status: 'on', provider: 'claude' })
    expect(store.getState().file).toMatchObject({ status: 'failed', error: changed })
    expect(store.getState().form).toStrictEqual({ ...filled, name: '적은이름' })

    await store.getState().pickFile(pdf())
    expect(extract).toHaveBeenLastCalledWith(btoa(PDF), 'claude')
    expect(store.getState().file).toMatchObject({ status: 'done' })
  })

  it.each([
    ['500', new ApiError(500, 'CODE', '서버 오류')],
    ['통신 실패', new Error('끊김')],
  ])('%s이면 AI를 다시 불러오지 않는다', async (_, error) => {
    extract.mockRejectedValue(error)
    const store = await editing()

    await store.getState().pickFile(pdf())

    expect(loadSetting).toHaveBeenCalledTimes(1)
  })

  it('취소한 뒤에 온 400에는 다시 불러오지 않는다', async () => {
    const pending = deferred()
    const store = await editing()
    const picking = store.getState().pickFile(pdf())
    await called(1)

    store.getState().removeFile()
    pending.reject(new ApiError(400, 'CODE', '늦음'))
    await picking

    expect(loadSetting).toHaveBeenCalledTimes(1)
  })

  it('다시 불러온 뒤에 온 이전 응답과 실패는 버린다', async () => {
    for (const failing of [false, true]) {
      const late = deferredSetting()
      const store = closedEdit()
      const first = store.getState().loadAi()
      loadSetting.mockResolvedValueOnce(aiSetting({ provider: 'claude' }))
      await store.getState().loadAi()

      if (failing) late.reject(new Error('늦음'))
      else late.resolve(aiSetting({ enabled: false }))
      await first

      expect(store.getState().ai).toStrictEqual({ status: 'on', provider: 'claude' })
    }
  })

  it('창을 닫은 뒤에 온 응답은 버린다', async () => {
    const late = deferredSetting()
    const store = closedEdit()
    const loading = store.getState().loadAi()

    store.getState().requestClose()
    late.resolve(aiSetting())
    await loading

    expect(store.getState().ai).toStrictEqual({ status: 'checking' })
  })
})

describe('applicantFormStore 스킬', () => {
  beforeEach(() => {
    save.mockReset().mockResolvedValue()
    extract.mockReset().mockResolvedValue(resume)
    loadSetting.mockReset().mockResolvedValue(aiSetting())
  })

  it('쉼표를 적거나 붙여넣으면 알약이 되고, 같은 스킬은 더하지 않는다', () => {
    const store = closedRegister()

    store.getState().typeSkill('Figma')
    expect(store.getState()).toMatchObject({ skills: [], skillDraft: 'Figma' })
    store.getState().typeSkill('Figma,')
    store.getState().typeSkill('포토샵, 일본어')
    store.getState().typeSkill(' figma ')
    store.getState().commitSkill()

    expect(store.getState()).toMatchObject({ skills: ['Figma', '포토샵', '일본어'], skillDraft: '' })
    store.getState().removeSkill('포토샵')
    expect(store.getState().skills).toStrictEqual(['Figma', '일본어'])
    expect(save).not.toHaveBeenCalled()
  })

  it('적다 만 글자도 등록할 때 함께 보낸다', async () => {
    const store = opened('지원자B')
    store.getState().typeSkill('포토샵,')
    store.getState().typeSkill('일본어')

    await store.getState().submit()

    expect(save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ skills: ['포토샵', '일본어'] }))
  })

  it.each(['포토샵', '포토샵,'])('스킬만 적어도("%s") 닫을 때 한 번 더 묻는다', (text) => {
    const store = closedRegister()
    store.getState().typeSkill(text)

    store.getState().requestClose()

    expect(store.getState()).toMatchObject({ confirming: 'discard', done: false })
  })

  it('이력서를 올려도 전화번호와 스킬은 바뀌지 않는다', async () => {
    const store = await registering()
    store.getState().change('phone', '010-0000-0000')
    store.getState().typeSkill('포토샵,')

    await store.getState().pickFile(pdf())

    expect(store.getState().form.phone).toBe('010-0000-0000')
    expect(store.getState().skills).toStrictEqual(['포토샵'])
  })

  it('놓은 파일이 하나면 고른 것처럼 읽는다', async () => {
    const store = await registering()

    await store.getState().dropFiles([pdf()])

    expect(extract).toHaveBeenCalledTimes(1)
    expect(store.getState().file).toMatchObject({ status: 'done' })
  })

  it('파일을 여러 개 놓으면 읽지 않고 알리며, 다시 고르면 안내를 지운다', async () => {
    const store = await registering()
    store.getState().change('name', '적은이름')

    await store.getState().dropFiles([pdf(), pdf()])

    expect(extract).not.toHaveBeenCalled()
    expect(store.getState()).toMatchObject({ dropError: '파일을 하나만 올려 주세요', file: null })
    expect(store.getState().form.name).toBe('적은이름')
    await store.getState().pickFile(pdf())
    expect(store.getState().dropError).toBeNull()
  })

  it('AI가 꺼져 있거나 확인 중이면 놓아도 읽지 않는다', async () => {
    const checking = closedRegister()
    await checking.getState().dropFiles([pdf()])
    loadSetting.mockResolvedValue(aiSetting({ enabled: false }))
    const off = await registering()
    await off.getState().dropFiles([pdf()])
    await off.getState().dropFiles([pdf(), pdf()])

    expect(extract).not.toHaveBeenCalled()
    for (const store of [checking, off]) expect(store.getState()).toMatchObject({ file: null, dropError: null })
  })

  it('놓은 파일도 형식을 확인하고, 보내지 않은 파일은 따로 표시한다', async () => {
    const store = await registering()

    await store.getState().dropFiles([pdf('a.txt')])

    expect(extract).not.toHaveBeenCalled()
    expect(store.getState().file).toMatchObject({ status: 'failed', rejected: true })
  })

  it('PDF로 확인한 파일만 미리보기에 담고, 바꾸는 동안에는 앞의 것을 두며, 빼면 비운다', async () => {
    const store = await registering()
    const first = pdf()
    const picking = store.getState().pickFile(first)
    expect(store.getState().previewFile).toBeNull()
    await picking
    expect(store.getState().previewFile).toBe(first)

    const second = pdf('b.pdf')
    const replacing = store.getState().pickFile(second)
    expect(store.getState().previewFile).toBe(first)
    await replacing
    expect(store.getState().previewFile).toBe(second)

    await store.getState().pickFile(pdf('a.txt'))
    expect(store.getState().previewFile).toBeNull()

    await store.getState().pickFile(first)
    store.getState().removeFile()
    expect(store.getState().previewFile).toBeNull()
  })

  it('읽기에 실패해도 미리보기는 남는다', async () => {
    extract.mockRejectedValueOnce(new ApiError(500, 'CODE', '실패'))
    const store = await registering()

    await store.getState().pickFile(pdf())

    expect(store.getState().file).toMatchObject({ status: 'failed' })
    expect(store.getState().previewFile).not.toBeNull()
  })
})

describe('applicantFormStore 수정 창의 스킬', () => {
  beforeEach(() => {
    save.mockReset().mockResolvedValue()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => vi.restoreAllMocks())

  const editSkills = (skills = ['포토샵', '일본어']) => createApplicantEditStore({ initial: current, skills, save })

  it('저장되어 있는 스킬을 채우고, 바꾸지 않으면 보내지 않고 닫는다', async () => {
    const store = editSkills()
    expect(store.getState().skills).toStrictEqual(['포토샵', '일본어'])
    store.getState().typeSkill(' 포토샵 ')

    await store.getState().submit()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState().done).toBe(true)
  })

  it('더하거나 지우면 목록 전체를 보내고, 모두 지우면 빈 배열을 보낸다', async () => {
    const added = editSkills()
    added.getState().typeSkill('영어')
    await added.getState().submit()
    expect(save).toHaveBeenLastCalledWith({ skills: ['포토샵', '일본어', '영어'] })

    const cleared = editSkills()
    cleared.getState().removeSkill('포토샵')
    cleared.getState().removeSkill('일본어')
    await cleared.getState().submit()
    expect(save).toHaveBeenLastCalledWith({ skills: [] })
  })

  it('스킬을 바꾸지 않고 다른 칸을 고치면 skills를 보내지 않는다', async () => {
    const store = editSkills()
    store.getState().change('name', '지원자B')

    await store.getState().submit()

    expect(save).toHaveBeenCalledExactlyOnceWith({ name: '지원자B' })
  })

  it.each([
    ['알약', (store: ReturnType<typeof editSkills>) => store.getState().removeSkill('포토샵')],
    ['적다 만 글자', (store: ReturnType<typeof editSkills>) => store.getState().typeSkill('영어')],
  ])('%s만 바꾸고 닫으려 하면 한 번 더 묻는다', (_, change) => {
    const store = editSkills()
    change(store)

    store.getState().requestClose()

    expect(store.getState()).toMatchObject({ confirming: 'discard', done: false })
  })

  it('저장에 실패하면 알약이 남고 이유를 보여준다', async () => {
    save.mockRejectedValueOnce(new ApiError(400, 'CODE', '다른 사람이 먼저 바꿨습니다'))
    const store = editSkills()
    store.getState().typeSkill('영어,')

    await store.getState().submit()

    expect(store.getState()).toMatchObject({ error: '다른 사람이 먼저 바꿨습니다', done: false })
    expect(store.getState().skills).toStrictEqual(['포토샵', '일본어', '영어'])
  })

  it('이메일이 빈 지원자의 스킬만 고치면 보내지 않고 알린다', async () => {
    const store = createApplicantEditStore({ initial: { ...current, email: '' }, skills: [], save })
    store.getState().typeSkill('영어')

    await store.getState().submit()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState().error).toBe('이메일을 입력해 주세요')
  })
})
