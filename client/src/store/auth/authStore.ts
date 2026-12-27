import { create } from 'zustand'
import { ApiError } from '../../api/apiError.ts'
import { clearSession, getAuthUrl, getMe, hasSession, login, logout, onSessionEnd, type Me } from '../../model/auth/authApi.ts'
import { createLoginState, takeLoginRedirect } from '../../model/auth/loginRedirect.ts'

const EXPIRED_MESSAGE = '다시 로그인해 주세요'

interface AuthState {
  /** checking: 확인 중, loggedOut: 로그인 전, loggedIn: 로그인됨, error: 불러오지 못함 */
  status: 'checking' | 'loggedOut' | 'loggedIn' | 'error'
  me: Me | null
  /** Google 로그인 주소. 아직 받지 못했으면 null. */
  loginUrl: string | null
  /** 로그인 화면에 보여줄 안내. */
  message: string | null
  /** 접속하거나 다시 시도할 때 로그인 상태를 확인한다. */
  start: () => Promise<void>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>()((set, get) => {
  /** 로그인 화면을 보여주고, 버튼에 연결할 Google 로그인 주소를 받는다. */
  async function showLogin(message: string | null): Promise<void> {
    set({ status: 'loggedOut', me: null, loginUrl: null, message })
    set({ loginUrl: await getAuthUrl(createLoginState()) })
  }

  /** Google에서 돌아왔으면 로그인하고, 보관한 토큰이 있으면 내 정보를 가져온다. */
  async function enter(): Promise<void> {
    const redirect = await takeLoginRedirect()
    if (redirect.type === 'failure') {
      return showLogin('로그인하지 못했습니다. 다시 시도해 주세요')
    }
    if (redirect.type === 'none' && !hasSession()) {
      return showLogin(null)
    }
    try {
      if (redirect.type === 'success') {
        await login(redirect.code)
      }
      set({ status: 'loggedIn', me: await getMe() })
    } catch (error) {
      // 만료됐거나(401) 등록되지 않은 계정이면(403) 다시 로그인할 수 있게 한다
      if (!(error instanceof ApiError) || (error.status !== 401 && error.status !== 403)) {
        throw error
      }
      clearSession()
      return showLogin(error.message)
    }
  }

  /** 실패하면 에러 화면을 보여준다. */
  async function run(task: () => Promise<void>): Promise<void> {
    try {
      await task()
    } catch (error) {
      console.error(error)
      set({ status: 'error' })
    }
  }

  // 쓰는 도중에 토큰이 만료되면 로그인 화면으로 보낸다. 로그인된 화면에서만 해당한다
  onSessionEnd(() => {
    if (get().status === 'loggedIn') {
      void run(() => showLogin(EXPIRED_MESSAGE))
    }
  })

  return {
    status: 'checking',
    me: null,
    loginUrl: null,
    message: null,
    start: () => {
      set({ status: 'checking', message: null })
      return run(enter)
    },
    logout: () => {
      set({ status: 'checking', message: null })
      return run(async () => {
        await logout()
        await showLogin(null)
      })
    },
  }
})
