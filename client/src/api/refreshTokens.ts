import { ApiError } from './apiError.ts'
import { callServer } from './callServer.ts'
import { tokenStore, type Tokens } from './tokenStore.ts'

let refreshing: Promise<Tokens> | null = null

/**
 * 만료된 토큰을 새 토큰으로 바꾼다. 여러 요청이 동시에 불러도 갱신은 한 번만 한다.
 * RefreshToken을 쓸 수 없으면 토큰을 지우고 401 ApiError를 던진다.
 */
export function refreshTokens(expired: Tokens): Promise<Tokens> {
  const { tokens } = tokenStore.getState()
  if (tokens && tokens.accessToken !== expired.accessToken) {
    return Promise.resolve(tokens) // 먼저 끝난 다른 요청이 이미 갱신했다
  }
  refreshing ??= refresh(expired).finally(() => {
    refreshing = null
  })
  return refreshing
}

async function refresh({ refreshToken }: Tokens): Promise<Tokens> {
  const response = await callServer({ method: 'POST', url: '/auth/refresh', data: { refreshToken } })

  // 기다리는 동안 로그아웃했으면 새 토큰을 저장하지 않는다
  if (tokenStore.getState().tokens?.refreshToken !== refreshToken) {
    throw new ApiError(401, 'UNAUTHENTICATED', '다시 로그인해 주세요')
  }
  if (response.status !== 200) {
    if (response.status === 401) {
      tokenStore.getState().clear()
    }
    throw ApiError.from(response)
  }

  const tokens = response.data as Tokens
  tokenStore.getState().setTokens(tokens)
  return tokens
}
