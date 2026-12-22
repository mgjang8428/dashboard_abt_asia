import { DomainError } from '../../common/errors.ts'
import type { TokenResult } from '../../domain/auth/dto/authDto.ts'
import type { ApiRequest } from '../types.ts'

export interface AuthUrlRequest {
    /** Google에서 돌아올 때 그대로 돌려받을 값. */
    state: string
}

export interface AuthUrlResponse {
    url: string
}

export interface LoginRequest {
    /** Google에서 받은 code. */
    code: string
}

export interface RefreshRequest {
    refreshToken: string
}

export interface TokenResponse {
    accessToken: string
    refreshToken: string
}

export function parseAuthUrlRequest({ params }: ApiRequest): AuthUrlRequest {
    return { state: requireString(params?.state, 'state') }
}

export function parseLoginRequest({ data }: ApiRequest): LoginRequest {
    const { code } = (data ?? {}) as { code?: unknown }
    return { code: requireString(code, 'code') }
}

export function parseRefreshRequest({ data }: ApiRequest): RefreshRequest {
    const { refreshToken } = (data ?? {}) as { refreshToken?: unknown }
    return { refreshToken: requireString(refreshToken, 'refreshToken') }
}

export function toTokenResponse({ accessToken, refreshToken }: TokenResult): TokenResponse {
    return { accessToken, refreshToken }
}

/** 비어 있지 않은 문자열인지 확인한다. */
function requireString(value: unknown, name: string): string {
    if (typeof value !== 'string' || value === '') {
        throw new DomainError(`${name}은(는) 필수입니다`)
    }
    return value
}
