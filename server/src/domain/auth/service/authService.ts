import { ForbiddenError } from '../../../common/errors.ts'
import type { Account } from '../../account/entity/account.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { IdToken } from '../entity/idToken.ts'
import type { GoogleOAuthRepository } from '../repository/googleOAuthRepository.ts'
import type { SessionRepository } from '../repository/sessionRepository.ts'

export interface AuthServiceDeps {
    googleOAuthRepository: GoogleOAuthRepository
    sessionRepository: SessionRepository
    accountService: AccountService
    now: () => Date
}

export class AuthService {
    private readonly googleOAuthRepository: GoogleOAuthRepository
    private readonly sessionRepository: SessionRepository
    private readonly accountService: AccountService
    private readonly now: () => Date

    constructor({ googleOAuthRepository, sessionRepository, accountService, now }: AuthServiceDeps) {
        this.googleOAuthRepository = googleOAuthRepository
        this.sessionRepository = sessionRepository
        this.accountService = accountService
        this.now = now
    }

    /** Google 로그인 화면의 주소를 만든다. */
    getAuthUrl(state: string): string {
        return this.googleOAuthRepository.getAuthUrl(state)
    }

    /** Google에서 받은 code로 로그인하고 세션 토큰을 반환한다. 등록된 계정이 아니면 에러를 낸다. */
    login(code: string): string {
        const idToken = this.googleOAuthRepository.exchangeCode(code)
        this.assertTrusted(idToken)
        return this.sessionRepository.insert(this.findOrLinkAccount(idToken).account_num!)
    }

    /** 세션 토큰의 계정을 찾는다. 세션이 없거나 만료됐거나 계정이 삭제됐으면 null. */
    findAccount(token: string): Account | null {
        const accountNum = this.sessionRepository.findAccountNum(token)
        return accountNum === null ? null : this.accountService.findByNum(accountNum)
    }

    /** 세션을 지운다. */
    logout(token: string): void {
        this.sessionRepository.delete(token)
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
    private findOrLinkAccount(idToken: IdToken): Account {
        const linked = this.accountService.findBySub(idToken.sub)
        if (linked) {
            return linked
        }
        const account = this.accountService.findByEmail(idToken.email)
        if (!account || account.sub !== '') {
            throw this.notRegistered(idToken)
        }
        return this.accountService.saveSub(account.account_num!, idToken.sub)
    }

    private notRegistered(idToken: IdToken): ForbiddenError {
        return new ForbiddenError(`등록되지 않은 계정입니다: ${idToken.email}`)
    }
}
