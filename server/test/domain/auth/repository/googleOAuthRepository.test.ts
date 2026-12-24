import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UnauthenticatedError } from '../../../../src/common/errors.ts'
import { HttpGoogleOAuthRepository } from '../../../../src/domain/auth/repository/googleOAuthRepository.ts'

describe('HttpGoogleOAuthRepository', () => {
    const repository = new HttpGoogleOAuthRepository()
    const fetch = vi.fn()
    let properties: Record<string, string>

    beforeEach(() => {
        properties = {
            GOOGLE_CLIENT_ID: 'client-id',
            GOOGLE_CLIENT_SECRET: 'client-secret',
            GOOGLE_REDIRECT_URI: 'https://example.com/exec?a=1',
        }
        vi.stubGlobal('PropertiesService', {
            getScriptProperties: () => ({ getProperty: (name: string) => properties[name] ?? null }),
        })
        vi.stubGlobal('UrlFetchApp', { fetch })
        vi.stubGlobal('Utilities', {
            base64DecodeWebSafe: (value: string) => atob(value.replaceAll('-', '+').replaceAll('_', '/')),
            newBlob: (value: string) => ({ getDataAsString: () => value }),
        })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
        fetch.mockReset()
    })

    function respond(status: number, body: string): void {
        fetch.mockReturnValue({ getResponseCode: () => status, getContentText: () => body })
    }

    it('로그인 주소에 필요한 값을 인코딩해 담고 보안 비밀번호는 담지 않는다', () => {
        const url = new URL(repository.getAuthUrl('a&b=c'))

        expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
        expect(Object.fromEntries(url.searchParams)).toEqual({
            client_id: 'client-id',
            redirect_uri: 'https://example.com/exec?a=1',
            response_type: 'code',
            scope: 'openid email',
            prompt: 'select_account',
            state: 'a&b=c',
        })
    })

    it('code를 보내고 받은 ID 토큰의 내용을 읽는다', () => {
        const claims = { iss: 'accounts.google.com', aud: 'client-id', exp: 1, sub: '1', email: 'a@example.com', email_verified: true }
        respond(200, JSON.stringify({ id_token: `header.${btoa(JSON.stringify(claims))}.signature` }))

        expect(repository.exchangeCode('code-1')).toEqual(claims)
        expect(fetch).toHaveBeenCalledWith('https://oauth2.googleapis.com/token', {
            method: 'post',
            payload: {
                code: 'code-1',
                client_id: 'client-id',
                client_secret: 'client-secret',
                redirect_uri: 'https://example.com/exec?a=1',
                grant_type: 'authorization_code',
            },
            muteHttpExceptions: true,
        })
    })

    it.each([
        ['{ "error": "invalid_grant", "error_description": "code-1" }', 'invalid_grant'],
        ['<html>code-1</html>', '알 수 없음'],
    ])('교환에 실패하면 에러를 내고, 로그에는 이유만 남긴다', (body, reason) => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        respond(400, body)

        expect(() => repository.exchangeCode('code-1')).toThrow(UnauthenticatedError)
        expect(warn.mock.calls).toEqual([[`Google 토큰 교환 실패: 400 ${reason}`]])
    })

    it('스크립트 속성이 없으면 이름을 담아 에러를 낸다', () => {
        delete properties.GOOGLE_CLIENT_SECRET

        expect(() => repository.exchangeCode('code-1')).toThrow('스크립트 속성 GOOGLE_CLIENT_SECRET가 없습니다')
        expect(fetch).not.toHaveBeenCalled()
    })
})
