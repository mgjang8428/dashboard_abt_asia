import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLoginState, takeLoginRedirect } from '../../../src/auth/model/loginRedirect.ts'

describe('loginRedirect', () => {
  let parameter: Record<string, string>
  const replace = vi.fn((_state: unknown, params: Record<string, string>) => {
    parameter = params
  })

  beforeEach(() => {
    parameter = {}
    replace.mockClear()
    const saved = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
      removeItem: (key: string) => saved.delete(key),
    })
    vi.stubGlobal('window', {
      google: {
        script: {
          url: { getLocation: (handler: (location: unknown) => void) => handler({ parameter }) },
          history: { replace },
        },
      },
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('state가 같으면 code를 돌려주고 주소에서 지운다', async () => {
    parameter = { code: 'c', state: createLoginState() }

    expect(await takeLoginRedirect()).toEqual({ type: 'success', code: 'c' })
    expect(replace).toHaveBeenCalledWith(null, {}, '')
    expect(await takeLoginRedirect()).toEqual({ type: 'none' })
  })

  it('state가 다르면 실패이고, 한 번 쓴 state는 다시 쓸 수 없다', async () => {
    const state = createLoginState()
    parameter = { code: 'c', state: 'other' }
    expect(await takeLoginRedirect()).toEqual({ type: 'failure' })
    expect(replace).toHaveBeenCalledOnce()

    parameter = { code: 'c', state }
    expect(await takeLoginRedirect()).toEqual({ type: 'failure' })
  })

  it.each<Record<string, string>>([{ code: 'c' }, { code: 'c', state: '' }])('로그인을 시작한 적이 없으면 실패다 (%j)', async (params) => {
    parameter = params

    expect(await takeLoginRedirect()).toEqual({ type: 'failure' })
  })

  it('Google에서 취소하면 실패다', async () => {
    parameter = { error: 'access_denied', state: createLoginState() }

    expect(await takeLoginRedirect()).toEqual({ type: 'failure' })
    expect(replace).toHaveBeenCalledOnce()
  })

  it('그냥 접속했거나 GAS가 아니면 아무 일도 하지 않는다', async () => {
    expect(await takeLoginRedirect()).toEqual({ type: 'none' })
    vi.stubGlobal('window', {})
    expect(await takeLoginRedirect()).toEqual({ type: 'none' })
    expect(replace).not.toHaveBeenCalled()
  })
})
