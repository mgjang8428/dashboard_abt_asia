import { ConfigError, UnauthenticatedError } from '../../../common/errors.ts'
import { IdToken } from '../entity/idToken.ts'

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'

/** Google OAuth 2.0 서버와 통신한다. */
export interface GoogleOAuthRepository {
    getClientId(): string
    /** Google 로그인 화면의 주소를 만든다. state는 돌아올 때 그대로 돌려받는다. */
    getAuthUrl(state: string): string
    /** 로그인하고 받은 code를 ID 토큰으로 바꾼다. code가 잘못됐거나 만료됐으면 에러를 낸다. */
    exchangeCode(code: string): IdToken
}

/** 스크립트 속성의 OAuth 클라이언트로 실제 Google과 통신한다. code, 토큰, 보안 비밀번호는 로그에 남기지 않는다. */
export class HttpGoogleOAuthRepository implements GoogleOAuthRepository {
    getClientId(): string {
        return this.getProperty('GOOGLE_CLIENT_ID')
    }

    getAuthUrl(state: string): string {
        const query = {
            client_id: this.getClientId(),
            redirect_uri: this.getProperty('GOOGLE_REDIRECT_URI'),
            response_type: 'code',
            scope: 'openid email',
            prompt: 'select_account',
            state,
        }
        // GAS에는 URLSearchParams가 없다
        return `${AUTH_URL}?${Object.entries(query).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&')}`
    }

    exchangeCode(code: string): IdToken {
        const response = UrlFetchApp.fetch(TOKEN_URL, {
            method: 'post',
            payload: {
                code,
                client_id: this.getClientId(),
                client_secret: this.getProperty('GOOGLE_CLIENT_SECRET'),
                redirect_uri: this.getProperty('GOOGLE_REDIRECT_URI'),
                grant_type: 'authorization_code',
            },
            muteHttpExceptions: true,
        })
        const body = response.getContentText()
        if (response.getResponseCode() !== 200) {
            const reason = /"error"\s*:\s*"(\w+)"/.exec(body)?.[1] ?? '알 수 없음'
            console.warn(`Google 토큰 교환 실패: ${response.getResponseCode()} ${reason}`)
            throw new UnauthenticatedError()
        }
        return this.decode((JSON.parse(body) as { id_token: string }).id_token)
    }

    /** ID 토큰(JWT)의 내용을 읽는다. Google에서 직접 받은 토큰이라 서명은 확인하지 않는다. */
    private decode(idToken: string): IdToken {
        const bytes = Utilities.base64DecodeWebSafe(idToken.split('.')[1])
        return new IdToken(JSON.parse(Utilities.newBlob(bytes).getDataAsString()))
    }

    private getProperty(name: string): string {
        const value = PropertiesService.getScriptProperties().getProperty(name)
        if (!value) {
            throw new ConfigError(`스크립트 속성 ${name}가 없습니다`)
        }
        return value
    }
}
