import { createJSONStorage, persist } from 'zustand/middleware'
import { createStore } from 'zustand/vanilla'

export interface Tokens {
  accessToken: string
  refreshToken: string
}

interface TokenState {
  tokens: Tokens | null
  setTokens: (tokens: Tokens) => void
  clear: () => void
}

/** 로그인 토큰. sessionStorage에 보관해 새로고침하면 유지되고, 탭을 닫으면 사라진다. */
export const tokenStore = createStore<TokenState>()(
  persist(
    (set) => ({
      tokens: null,
      setTokens: (tokens) => set({ tokens }),
      clear: () => set({ tokens: null }),
    }),
    {
      name: 'auth-tokens',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ tokens }) => ({ tokens }),
    },
  ),
)
