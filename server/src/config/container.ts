import { asClass, asFunction, asValue, createContainer, type AwilixContainer } from 'awilix/browser'
import { AccountRepository } from '../domain/account/repository/accountRepository.ts'
import { ACCOUNT_HEADERS, AccountMapper } from '../domain/account/repository/mapper/accountMapper.ts'
import { AccountService } from '../domain/account/service/accountService.ts'
import { GoogleSheetClient, type SheetClient } from '../common/sheet/sheetClient.ts'
import { ScriptLock, type Lock } from '../common/lock/scriptLock.ts'
import { SyncLogger } from '../common/syncLogger.ts'
import { HttpGoogleOAuthRepository, type GoogleOAuthRepository } from '../domain/auth/repository/googleOAuthRepository.ts'
import { CacheAccessTokenRepository, type AccessTokenRepository } from '../domain/auth/repository/accessTokenRepository.ts'
import { SESSION_HEADERS, SessionMapper } from '../domain/auth/repository/mapper/sessionMapper.ts'
import { SessionRepository } from '../domain/auth/repository/sessionRepository.ts'
import { GasTokenGenerator, type TokenGenerator } from '../domain/auth/repository/tokenGenerator.ts'
import { AuthService } from '../domain/auth/service/authService.ts'
import { SessionService } from '../domain/auth/service/sessionService.ts'
import { USER_HEADERS, UserMapper } from '../domain/user/repository/mapper/userMapper.ts'
import { UserRepository } from '../domain/user/repository/userRepository.ts'
import { UserService } from '../domain/user/service/userService.ts'

/** 컨테이너에 등록된 것. 이름은 각 클래스의 생성자가 받는 의존성 이름과 같아야 한다. */
export interface Cradle {
    now: () => Date
    lock: Lock
    syncLogger: SyncLogger
    accountSheet: SheetClient
    accountMapper: AccountMapper
    accountRepository: AccountRepository
    accountService: AccountService
    userSheet: SheetClient
    userMapper: UserMapper
    userRepository: UserRepository
    userService: UserService
    googleOAuthRepository: GoogleOAuthRepository
    tokenGenerator: TokenGenerator
    accessTokenRepository: AccessTokenRepository
    sessionSheet: SheetClient
    sessionMapper: SessionMapper
    sessionRepository: SessionRepository
    sessionService: SessionService
    authService: AuthService
}

/** 의존성을 모두 등록한 컨테이너를 만든다. 꺼낼 때 필요한 것을 만들어 연결하고, 한 번 만든 것은 다시 쓴다. */
export function createAppContainer(): AwilixContainer<Cradle> {
    return createContainer<Cradle>({ strict: true }).register({
        now: asValue(() => new Date()),
        lock: asClass(ScriptLock).singleton(),
        syncLogger: asClass(SyncLogger).singleton(),
        accountSheet: asFunction(() => new GoogleSheetClient('accounts', ACCOUNT_HEADERS)).singleton(),
        accountMapper: asClass(AccountMapper).singleton(),
        accountRepository: asClass(AccountRepository).singleton(),
        accountService: asClass(AccountService).singleton(),
        userSheet: asFunction(() => new GoogleSheetClient('users', USER_HEADERS)).singleton(),
        userMapper: asClass(UserMapper).singleton(),
        userRepository: asClass(UserRepository).singleton(),
        userService: asClass(UserService).singleton(),
        googleOAuthRepository: asClass(HttpGoogleOAuthRepository).singleton(),
        tokenGenerator: asClass(GasTokenGenerator).singleton(),
        accessTokenRepository: asClass(CacheAccessTokenRepository).singleton(),
        sessionSheet: asFunction(() => new GoogleSheetClient('sessions', SESSION_HEADERS)).singleton(),
        sessionMapper: asClass(SessionMapper).singleton(),
        sessionRepository: asClass(SessionRepository).singleton(),
        sessionService: asClass(SessionService).singleton(),
        authService: asClass(AuthService).singleton(),
    })
}

export const container = createAppContainer()
