import { api } from '../../api/api.ts'
import { tokenStore, type Tokens } from '../../api/tokenStore.ts'

/** 로그인한 사람의 정보. */
export interface Me {
  email: string
  is_admin: boolean
  /** 권한의 이름. 권한 탭에 없으면 null. */
  role_name: string | null
  /** 볼 수 있는 메뉴. 화면에 보여줄 때만 쓴다. */
  menus: string[]
  /** 직원 정보가 삭제됐으면 null. */
  employee: {
    name: string
    corporation: string
    team: string
    part: string
  } | null
}

export async function getAuthUrl(state: string): Promise<string> {
  const { data } = await api.get<{ url: string }>('/auth/url', { state }, { anonymous: true })
  return data.url
}

/** Google에서 받은 code로 로그인하고 토큰을 보관한다. */
export async function login(code: string): Promise<void> {
  const { data } = await api.post<Tokens>('/auth/login', { code }, { anonymous: true })
  tokenStore.getState().setTokens(data)
}

export async function getMe(): Promise<Me> {
  return (await api.get<Me>('/me')).data
}

/** 서버에 알리고 토큰을 지운다. 서버에 알리지 못해도 이 브라우저에서는 로그아웃한다. */
export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout')
  } catch (error) {
    console.warn('서버에서 로그아웃하지 못했습니다', error)
  } finally {
    clearSession()
  }
}

/** 보관한 토큰이 있는지 확인한다. 토큰을 아직 쓸 수 있는지는 서버를 불러야 알 수 있다. */
export function hasSession(): boolean {
  return tokenStore.getState().tokens !== null
}

export function clearSession(): void {
  tokenStore.getState().clear()
}

/** 토큰이 지워질 때(만료, 로그아웃) 부를 함수를 등록한다. */
export function onSessionEnd(handler: () => void): void {
  tokenStore.subscribe((state, previous) => {
    if (previous.tokens && !state.tokens) {
      handler()
    }
  })
}
