import { container } from '../../config/container.ts'
import {
    parseAuthUrlRequest,
    parseLoginRequest,
    parseRefreshRequest,
    toTokenResponse,
    type AuthUrlResponse,
} from '../dto/authDto.ts'
import type { Handler } from '../types.ts'

/** Google 로그인 화면의 주소를 돌려준다. */
export const getUrl: Handler = (request) => {
    const { state } = parseAuthUrlRequest(request)
    const data: AuthUrlResponse = { url: container.cradle.authService.getAuthUrl(state) }
    return { status: 200, data }
}

/** Google에서 받은 code로 로그인하고 두 토큰을 돌려준다. */
export const login: Handler = (request) => {
    const { code } = parseLoginRequest(request)
    return { status: 200, data: toTokenResponse(container.cradle.authService.login(code)) }
}

/** RefreshToken으로 두 토큰을 새로 발급한다. */
export const refresh: Handler = (request) => {
    const { refreshToken } = parseRefreshRequest(request)
    return { status: 200, data: toTokenResponse(container.cradle.sessionService.refresh(refreshToken)) }
}

/** 요청에 담긴 AccessToken과 그 세션을 지운다. */
export const logout: Handler = (request) => {
    // secure API라서 인증 필터가 토큰을 이미 확인했다
    container.cradle.sessionService.delete(request.token!)
    return { status: 200, data: null }
}
