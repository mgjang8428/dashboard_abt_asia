import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import type { Candidate, Confirmation, InviteResult } from '../../../src/model/recruit/invitationApi.ts'
import { createInviteStore, selectMatches, selectWaiting } from '../../../src/store/recruit/inviteStore.ts'

const invite = vi.fn<(email: string, confirmation?: Confirmation) => Promise<InviteResult | null>>()
const cancel = vi.fn<(invitationId: number) => Promise<boolean>>()
const load = vi.fn<() => Promise<Candidate[]>>()
let invitedEmails: string[] = []
const options = { invite, cancel, load, invitedEmails: () => invitedEmails }
const people = [
  { name: '면접관A', email: 'aa@example.com' },
  { name: '면접관B', email: 'bb@example.com' },
]
const failure = () => new ApiError(400, 'X', '퇴사했거나 삭제된 사람은 초대할 수 없어요')

const invited: InviteResult = { result: 'INVITED', invitations: [] }
const unknown = (is_company_email = true): InviteResult => ({ result: 'NOT_REGISTERED', is_company_email })
const blocked = (result: 'BLOCKED' | 'BLOCKED_INVITED' = 'BLOCKED'): InviteResult => ({
  result,
  account_id: 7,
  name: '면접관A',
  email: 'a@example.com',
})

function typed(email = 'a@example.com') {
  const store = createInviteStore(options)
  store.getState().change(email)
  return store
}

/** 원하는 때에 응답하는 요청. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

describe('inviteStore', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    invite.mockReset().mockResolvedValue(invited)
    cancel.mockReset().mockResolvedValue(true)
    load.mockReset().mockResolvedValue(people)
    invitedEmails = []
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(['', '   '])('입력이 "%s"이면 보내지 않는다', async (email) => {
    await typed(email).getState().submit()

    expect(invite).not.toHaveBeenCalled()
  })

  it('형식이 틀리면 보내지 않고 안내한다', async () => {
    const store = typed('abc')

    await store.getState().submit()

    expect(invite).not.toHaveBeenCalled()
    expect(store.getState().error).toBe('이메일 형식이 올바르지 않아요')
  })

  it('초대되면 입력 칸을 비운다', async () => {
    const store = typed(' a@example.com ')

    await store.getState().submit()

    expect(invite).toHaveBeenCalledExactlyOnceWith('a@example.com', undefined)
    expect(store.getState()).toMatchObject({ email: '', notice: null, error: null })
  })

  it('처음 보는 이메일은 한 번 더 누르면 REGISTER로 보낸다', async () => {
    invite.mockResolvedValueOnce(unknown(false))
    const store = typed()
    await store.getState().submit()
    expect(store.getState().notice).toEqual({
      kind: 'NOT_REGISTERED',
      email: 'a@example.com',
      isCompanyEmail: false,
    })

    await store.getState().pressEnter(false)

    expect(invite).toHaveBeenLastCalledWith('a@example.com', { confirm: 'REGISTER' })
    expect(store.getState()).toMatchObject({ email: '', notice: null })
  })

  it('이메일을 고치면 안내가 사라지고 다음 요청에 confirm이 없다', async () => {
    invite.mockResolvedValueOnce(unknown())
    const store = typed()
    await store.getState().submit()

    store.getState().change('b@example.com')
    expect(store.getState().notice).toBeNull()
    await store.getState().submit()

    expect(invite).toHaveBeenLastCalledWith('b@example.com', undefined)
  })

  it.each([
    ['BLOCKED', 'ACTIVATE'],
    ['BLOCKED_INVITED', 'ACTIVATE_ONLY'],
  ] as const)('%s는 상자의 버튼을 눌러야 %s를 보낸다', async (result, confirm) => {
    invite.mockResolvedValue(blocked(result))
    const store = typed()
    await store.getState().submit()

    await store.getState().submit()
    await store.getState().pressEnter(false)
    expect(invite.mock.calls.every(([, confirmation]) => confirmation === undefined)).toBe(true)

    await store.getState().activate()

    expect(invite).toHaveBeenLastCalledWith('a@example.com', { confirm, account_id: 7 })
  })

  it('확인한 요청에 다른 안내가 오면 바꿔 보여주고 다시 보내지 않는다', async () => {
    invite.mockResolvedValueOnce(unknown()).mockResolvedValueOnce(blocked())
    const store = typed()
    await store.getState().submit()

    await store.getState().submit()

    expect(store.getState().notice).toMatchObject({ kind: 'BLOCKED', accountId: 7 })
    expect(invite).toHaveBeenCalledTimes(2)
  })

  it('이미 초대된 사람이면 이유를 보여주고 이메일을 둔다', async () => {
    invite.mockResolvedValue({ result: 'ALREADY_INVITED', invitations: [] })
    const store = typed()

    await store.getState().submit()

    expect(store.getState()).toMatchObject({ email: 'a@example.com', error: '이미 초대된 사람이에요' })
  })

  it('실패하면 이메일과 이유를 남기고, 다음에는 confirm 없이 보낸다', async () => {
    invite.mockResolvedValueOnce(unknown()).mockRejectedValueOnce(failure())
    const store = typed()
    await store.getState().submit()

    await store.getState().submit()
    expect(store.getState()).toMatchObject({
      email: 'a@example.com',
      notice: null,
      error: '퇴사했거나 삭제된 사람은 초대할 수 없어요',
    })

    await store.getState().submit()
    expect(invite).toHaveBeenLastCalledWith('a@example.com', undefined)
  })

  it('한글 조합 중이거나 누르고 있는 Enter는 보내지 않는다', async () => {
    const store = typed()

    await store.getState().pressEnter(true)
    await store.getState().pressEnter(false, true)

    expect(invite).not.toHaveBeenCalled()
  })

  it('응답이 오기 전에 누른 것은 보내지도, 확인으로 보지도 않는다', async () => {
    const request = deferred<InviteResult>()
    invite.mockReturnValue(request.promise)
    const store = typed()
    const first = store.getState().submit()

    await store.getState().submit()
    request.resolve(unknown())
    await first

    expect(invite).toHaveBeenCalledTimes(1)
  })

  it.each([true, false])('창을 닫은 뒤에 온 결과는 창을 바꾸지 않는다 (성공: %s)', async (succeeds) => {
    const request = deferred<InviteResult>()
    invite.mockReturnValue(request.promise)
    const store = typed()
    const inviting = store.getState().submit()
    store.getState().close()

    if (succeeds) request.resolve(unknown())
    else request.reject(failure())
    await inviting

    expect(store.getState()).toMatchObject({ email: 'a@example.com', notice: null, error: null })
  })

  it('취소는 확인한 뒤에만 보내고, 그대로 두면 보내지 않는다', async () => {
    const store = typed()
    store.getState().ask(1)
    store.getState().ask(2)
    expect(store.getState().asking).toBe(2)

    store.getState().keep()
    await store.getState().cancel()
    expect(cancel).not.toHaveBeenCalled()

    store.getState().ask(2)
    await store.getState().cancel()
    expect(cancel).toHaveBeenCalledExactlyOnceWith(2)
    expect(store.getState().asking).toBeNull()
  })

  it('취소에 실패하면 줄을 되돌리고 이유를 남긴다', async () => {
    cancel.mockRejectedValue(new Error('network'))
    const store = typed()
    store.getState().ask(1)

    await store.getState().cancel()

    expect(store.getState()).toMatchObject({
      asking: null,
      cancelError: '초대를 취소하지 못했습니다. 다시 시도해 주세요',
    })
  })
})

describe('inviteStore 추천 목록', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    invite.mockReset().mockResolvedValue(invited)
    load.mockReset().mockResolvedValue(people)
    invitedEmails = []
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  async function loaded(email = '면접') {
    const store = typed(email)
    await store.getState().load()
    return store
  }

  const shown = (store: ReturnType<typeof typed>) =>
    selectMatches(store.getState(), invitedEmails).map((match) => match.email)

  it('초대된 사람은 빠지고 취소하면 다시 나오며, 다시 받지 않는다', async () => {
    const store = await loaded()

    invitedEmails = ['aa@example.com']
    expect(shown(store)).toEqual(['bb@example.com'])
    invitedEmails = []
    expect(shown(store)).toEqual(['aa@example.com', 'bb@example.com'])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('고르면 이메일만 채우고 닫으며, 초대를 눌러야 confirm 없이 보낸다', async () => {
    const store = await loaded()

    store.getState().pick('bb@example.com')

    expect(store.getState().email).toBe('bb@example.com')
    expect(shown(store)).toEqual([])
    expect(invite).not.toHaveBeenCalled()

    await store.getState().submit()
    expect(invite).toHaveBeenCalledExactlyOnceWith('bb@example.com', undefined)
  })

  it('↓↑로 고르고 Enter를 누르면 채우기만 하며, 누르고 있어도 보내지 않는다', async () => {
    const store = await loaded()
    store.getState().pressArrow(1, false)
    store.getState().pressArrow(1, false)
    store.getState().pressArrow(1, false)
    expect(store.getState().highlighted).toBe('bb@example.com')
    store.getState().pressArrow(-1, false)

    await store.getState().pressEnter(false)
    await store.getState().pressEnter(false, true)

    expect(store.getState().email).toBe('aa@example.com')
    expect(invite).not.toHaveBeenCalled()
  })

  it('고른 줄이 없으면 Enter는 초대이고 목록을 닫는다', async () => {
    const store = await loaded('aa@example.com')
    store.getState().pressArrow(1, false)
    store.getState().pressArrow(-1, false)
    expect(shown(store)).toHaveLength(1)

    await store.getState().pressEnter(false)

    expect(invite).toHaveBeenCalledExactlyOnceWith('aa@example.com', undefined)
    expect(shown(store)).toEqual([])
  })

  it('한글 조합 중의 ↑↓Enter는 고르거나 보내지 않는다', async () => {
    const store = await loaded()
    store.getState().pressArrow(1, true)
    expect(store.getState().highlighted).toBeNull()

    store.getState().pressArrow(1, false)
    await store.getState().pressEnter(true)

    expect(store.getState().email).toBe('면접')
    expect(invite).not.toHaveBeenCalled()
  })

  it('Esc는 떠 있는 목록만 닫고, 다음 Esc는 창에 맡긴다. ↓로 다시 연다', async () => {
    const store = await loaded()

    expect(store.getState().pressEscape()).toBe(true)
    expect(store.getState().email).toBe('면접')
    expect(shown(store)).toEqual([])
    expect(store.getState().pressEscape()).toBe(false)

    store.getState().pressArrow(1, false)
    expect(shown(store)).toHaveLength(2)
  })

  it.each(['submit', 'pressEscape'] as const)('받는 중에 %s 하면 다 받아도 띄우지 않는다', async (action) => {
    const request = deferred<Candidate[]>()
    load.mockReturnValue(request.promise)
    const store = typed('aa')
    const loading = store.getState().load()
    expect(selectWaiting(store.getState())).toBe(true)

    await store.getState()[action]()
    expect(selectWaiting(store.getState())).toBe(false)
    request.resolve(people)
    await loading

    expect(shown(store)).toEqual([])
  })

  it('받는 중에도 끝까지 적어 초대할 수 있다', async () => {
    load.mockReturnValue(deferred<Candidate[]>().promise)
    const store = typed('aa@example.com')
    void store.getState().load()

    await store.getState().submit()

    expect(invite).toHaveBeenCalledExactlyOnceWith('aa@example.com', undefined)
  })

  it('초대를 보내는 중에는 ↓로 목록을 다시 열지 않는다', async () => {
    const request = deferred<InviteResult>()
    invite.mockReturnValue(request.promise)
    const store = await loaded('aa@example.com')
    const sending = store.getState().submit()

    store.getState().pressArrow(1, false)
    expect(shown(store)).toEqual([])

    request.resolve(unknown())
    await sending
  })

  it('받지 못해도 끝까지 적어 초대할 수 있다', async () => {
    load.mockRejectedValue(new Error('network'))
    const store = await loaded('aa@example.com')
    expect(store.getState().loadFailed).toBe(true)

    await store.getState().submit()

    expect(invite).toHaveBeenCalledExactlyOnceWith('aa@example.com', undefined)
  })

  it('창을 닫은 뒤에 온 목록은 버린다', async () => {
    const request = deferred<Candidate[]>()
    load.mockReturnValue(request.promise)
    const store = typed('aa')
    const loading = store.getState().load()
    store.getState().close()

    request.resolve(people)
    await loading

    expect(store.getState().candidates).toBeNull()
  })
})
