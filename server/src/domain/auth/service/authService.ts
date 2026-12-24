import { ForbiddenError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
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
    lock: Lock
    now: () => Date
}

export class AuthService {
    private readonly googleOAuthRepository: GoogleOAuthRepository
    private readonly sessionService: SessionService
    private readonly accountService: AccountService
    private readonly lock: Lock
    private readonly now: () => Date

    constructor({ googleOAuthRepository, sessionService, accountService, lock, now }: AuthServiceDeps) {
        this.googleOAuthRepository = googleOAuthRepository
        this.sessionService = sessionService
        this.accountService = accountService
        this.lock = lock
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
        // 거부할 요청은 잠금을 기다리지 않게 먼저 확인한다
        this.findLinkableAccount(idToken)
        return this.lock.run(() => {
            // 기다리는 동안 관리자가 메일을 바꾸거나 차단했을 수 있으므로 다시 찾는다
            const { account_id } = this.findLinkableAccount(idToken)
            return this.accountService.saveSub(account_id, idToken.sub)
        })
    }

    /** 메일이 같고 아직 로그인한 적이 없는 활성 계정을 찾는다. 없으면 에러를 낸다. */
    private findLinkableAccount(idToken: IdToken): AccountResult {
        const account = this.accountService.findByEmail(idToken.email)
        if (!account || account.sub !== '') {
            throw this.notRegistered(idToken)
        }
        this.assertNotBlocked(account)
        return account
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
