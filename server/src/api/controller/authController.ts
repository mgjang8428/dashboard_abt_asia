import { DomainError } from '../../common/errors.ts'
import { container } from '../../config/container.ts'
import type { Handler } from '../types.ts'

/** Google 로그인 화면의 주소를 돌려준다. */
export const getUrl: Handler = (request) => {
    const state = requireString(request.params?.state, 'state')
    return { status: 200, data: { url: container.cradle.authService.getAuthUrl(state) } }
}

/** Google에서 받은 code로 로그인하고 두 토큰을 돌려준다. */
export const login: Handler = (request) => {
    const { code } = (request.data ?? {}) as { code?: unknown }
    return { status: 200, data: container.cradle.authService.login(requireString(code, 'code')) }
}

/** RefreshToken으로 두 토큰을 새로 발급한다. */
export const refresh: Handler = (request) => {
    const { refreshToken } = (request.data ?? {}) as { refreshToken?: unknown }
    return { status: 200, data: container.cradle.sessionService.refresh(requireString(refreshToken, 'refreshToken')) }
}

/** 요청에 담긴 AccessToken과 그 세션을 지운다. */
export const logout: Handler = (request) => {
    container.cradle.sessionService.delete(requireString(request.token, 'token'))
    return { status: 200, data: null }
}

/** 비어 있지 않은 문자열인지 확인한다. */
function requireString(value: unknown, name: string): string {
    if (typeof value !== 'string' || value === '') {
        throw new DomainError(`${name}은(는) 필수입니다`)
    }
    return value
}
