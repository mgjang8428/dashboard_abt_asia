import { UnauthenticatedError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import type { AccountResult } from '../../account/dto/accountDto.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { TokenResult } from '../dto/authDto.ts'
import { Session } from '../entity/session.ts'
import type { AccessTokenRepository } from '../repository/accessTokenRepository.ts'
import type { SessionRepository } from '../repository/sessionRepository.ts'
import type { TokenGenerator } from '../repository/tokenGenerator.ts'

export interface SessionServiceDeps {
    sessionRepository: SessionRepository
    accessTokenRepository: AccessTokenRepository
    tokenGenerator: TokenGenerator
    accountService: AccountService
    lock: Lock
    now: () => Date
    logger: Logger
}

export class SessionService {
    private readonly sessionRepository: SessionRepository
    private readonly accessTokenRepository: AccessTokenRepository
    private readonly tokenGenerator: TokenGenerator
    private readonly accountService: AccountService
    private readonly lock: Lock
    private readonly now: () => Date
    private readonly logger: Logger

    constructor(deps: SessionServiceDeps) {
        this.sessionRepository = deps.sessionRepository
        this.accessTokenRepository = deps.accessTokenRepository
        this.tokenGenerator = deps.tokenGenerator
        this.accountService = deps.accountService
        this.lock = deps.lock
        this.now = deps.now
        this.logger = deps.logger
    }

    /** 세션을 만들고 두 토큰을 발급한다. 만료된 세션은 이때 함께 지운다. */
    create(accountId: number): TokenResult {
        const key = this.tokenGenerator.random()
        const secret = this.tokenGenerator.random()
        const session = this.lock.run(() => {
            const now = this.now()
            this.sessionRepository.deleteExpired(now)
            return this.sessionRepository.insert(
                Session.create(accountId, this.tokenGenerator.hash(key), this.tokenGenerator.hash(secret), now),
            )
        })
        return this.issueTokens(session, key, secret)
    }

    /** AccessToken의 계정을 찾는다. 토큰이 없거나 만료됐거나, 계정이 삭제·차단됐으면 null. */
    findAccount(accessToken: string): AccountResult | null {
        const owner = this.accessTokenRepository.find(this.tokenGenerator.hash(accessToken))
        return owner && this.findUsableAccount(owner.accountId)
    }

    /** RefreshToken으로 두 토큰을 새로 발급한다. 쓸 수 없는 토큰이면 에러를 낸다. */
    refresh(refreshToken: string): TokenResult {
        const [key, secret = ''] = refreshToken.split('.')
        const newSecret = this.tokenGenerator.random()
        // 에러를 잠금 안에서 던지면 지운 세션이 시트에 바로 반영되지 않으므로, 결과를 받아 밖에서 던진다
        const session = this.lock.run(() => this.rotate(key, secret, newSecret))
        if (!session) {
            throw new UnauthenticatedError()
        }
        return this.issueTokens(session, key, newSecret)
    }

    /** AccessToken과 그 세션을 지운다. 없는 토큰이면 아무것도 하지 않는다. */
    delete(accessToken: string): void {
        const tokenHash = this.tokenGenerator.hash(accessToken)
        const owner = this.accessTokenRepository.find(tokenHash)
        if (owner) {
            this.accessTokenRepository.delete(tokenHash)
            this.lock.run(() => this.sessionRepository.delete(owner.sessionId))
            this.logger.info('로그아웃')
        }
    }

    /**
     * 세션의 비밀 값을 교체한다. 쓸 수 없는 토큰이면 null.
     * 이미 교체한 옛 값이 쓰이면 훔친 토큰으로 보고 세션을 지운다. 계정이 삭제·차단됐을 때도 지운다.
     */
    private rotate(key: string, secret: string, newSecret: string): Session | null {
        const now = this.now()
        const session = this.sessionRepository.findByKey(this.tokenGenerator.hash(key))
        if (!session || session.isExpired(now)) {
            return null
        }
        if (!this.findUsableAccount(session.account_id) || !session.accepts(this.tokenGenerator.hash(secret), now)) {
            this.sessionRepository.delete(session.session_id!)
            return null
        }
        session.rotate(this.tokenGenerator.hash(newSecret), now)
        this.sessionRepository.update(session)
        return session
    }

    /** 로그인할 수 있는 계정을 찾는다. 없거나 삭제·차단됐으면 null. */
    private findUsableAccount(accountId: number): AccountResult | null {
        const account = this.accountService.findById(accountId)
        return account?.status === 'ACTIVE' ? account : null
    }

    /** 새 AccessToken을 저장하고 두 토큰을 돌려준다. */
    private issueTokens(session: Session, key: string, secret: string): TokenResult {
        const accessToken = this.tokenGenerator.random()
        this.accessTokenRepository.insert(this.tokenGenerator.hash(accessToken), {
            sessionId: session.session_id!,
            accountId: session.account_id,
        })
        return { accessToken, refreshToken: `${key}.${secret}` }
    }
}
