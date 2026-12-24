import { ForbiddenError } from '../../../common/errors.ts'
import type { AccountResult } from '../../account/dto/accountDto.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { TokenResult } from '../dto/authDto.ts'
import type { IdToken } from '../entity/idToken.ts'
import type { GoogleOAuthRepository } from '../repository/googleOAuthRepository.ts'
import type { SessionService } from './sessionService.ts'

export interface AuthServiceDeps {
    googleOAuthRepository: GoogleOAuthRepository
    sessionService: SessionService
    accountService: AccountService
    now: () => Date
}

export class AuthService {
    private readonly googleOAuthRepository: GoogleOAuthRepository
    private readonly sessionService: SessionService
    private readonly accountService: AccountService
    private readonly now: () => Date

    constructor({ googleOAuthRepository, sessionService, accountService, now }: AuthServiceDeps) {
        this.googleOAuthRepository = googleOAuthRepository
        this.sessionService = sessionService
        this.accountService = accountService
        this.now = now
    }

    /** Google 로그인 화면의 주소를 만든다. */
    getAuthUrl(state: string): string {
        return this.googleOAuthRepository.getAuthUrl(state)
    }

    /** Google에서 받은 code로 로그인하고 두 토큰을 반환한다. 등록되지 않았거나 차단된 계정이면 에러를 낸다. */
    login(code: string): TokenResult {
        const idToken = this.googleOAuthRepository.exchangeCode(code)
        this.assertTrusted(idToken)
        return this.sessionService.create(this.findOrLinkAccount(idToken).account_id)
    }

    /** 믿을 수 없는 ID 토큰이면 에러를 낸다. 이유는 항목 이름만 로그에 남긴다. */
    private assertTrusted(idToken: IdToken): void {
        const invalid = idToken.findInvalidFields(this.googleOAuthRepository.getClientId(), this.now())
        if (invalid.length > 0) {
            console.warn(`ID 토큰 확인 실패: ${invalid.join(', ')}`)
            throw this.notRegistered(idToken)
        }
    }

    /**
     * sub로 계정을 찾는다. 없으면 메일로 찾아 sub를 저장한다(첫 로그인).
     * 메일이 같아도 다른 sub가 저장돼 있으면 메일을 다시 받은 다른 사람이므로 거부한다.
     */
    private findOrLinkAccount(idToken: IdToken): AccountResult {
        const linked = this.accountService.findBySub(idToken.sub)
        if (linked) {
            this.assertNotBlocked(linked)
            return linked
        }
        const account = this.accountService.findByEmail(idToken.email)
        if (!account || account.sub !== '') {
            throw this.notRegistered(idToken)
        }
        this.assertNotBlocked(account)
        return this.accountService.saveSub(account.account_id, idToken.sub)
    }

    /** 차단된 계정이면 에러를 낸다. */
    private assertNotBlocked(account: AccountResult): void {
        if (account.status !== 'ACTIVE') {
            throw new ForbiddenError(`차단된 계정입니다: ${account.email}`)
        }
    }

    private notRegistered(idToken: IdToken): ForbiddenError {
        return new ForbiddenError(`등록되지 않은 계정입니다: ${idToken.email}`)
    }
}
