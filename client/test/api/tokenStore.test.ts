import { beforeEach, describe, expect, it, vi } from 'vitest'

describe('tokenStore', () => {
  const tokens = { accessToken: 'a', refreshToken: 'r' }
  const saved = new Map<string, string>()

  beforeEach(() => {
    saved.clear()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
      removeItem: (key: string) => saved.delete(key),
    })
  })

  /** 새로고침한 것처럼 store를 새로 만든다. */
  async function load() {
    vi.resetModules()
    return (await import('../../src/api/tokenStore.ts')).tokenStore
  }

  it('새로고침해도 토큰이 남고, 지우면 남지 않는다', async () => {
    const store = await load()
    store.getState().setTokens(tokens)

    const reloaded = await load()
    expect(reloaded.getState().tokens).toEqual(tokens)

    reloaded.getState().clear()
    expect((await load()).getState().tokens).toBeNull()
  })
})
