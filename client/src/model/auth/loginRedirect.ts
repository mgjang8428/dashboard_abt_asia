import { getGoogleScript } from '../../api/gas.ts'

const STATE_KEY = 'login-state'

export type LoginRedirect =
  /** Google에서 돌아온 것이 아니다. */
  | { type: 'none' }
  | { type: 'success'; code: string }
  /** 사용자가 취소했거나, 이 브라우저에서 시작한 로그인이 아니다. */
  | { type: 'failure' }

/** 로그인을 시작할 때 쓸 임의의 값을 만들어 저장한다. 돌아왔을 때 이 값으로 내가 시작한 로그인인지 확인한다. */
export function createLoginState(): string {
  const state = crypto.randomUUID()
  sessionStorage.setItem(STATE_KEY, state)
  return state
}

/** 주소에서 Google 로그인 결과를 읽고, 주소창에서 지운다. 저장한 state는 한 번만 쓴다. */
export async function takeLoginRedirect(): Promise<LoginRedirect> {
  const script = getGoogleScript()
  if (!script) {
    return { type: 'none' }
  }
  const { code, state, error } = await new Promise<Record<string, string | undefined>>((resolve) => {
    script.url.getLocation(({ parameter }) => resolve(parameter))
  })
  if (!code && !error) {
    return { type: 'none' }
  }

  script.history.replace(null, {}, '')
  const savedState = sessionStorage.getItem(STATE_KEY)
  sessionStorage.removeItem(STATE_KEY)
  return code && savedState && state === savedState ? { type: 'success', code } : { type: 'failure' }
}
