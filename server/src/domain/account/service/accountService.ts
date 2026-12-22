import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import { toAccountResult, type AccountResult } from '../dto/accountDto.ts'
import { Account } from '../entity/account.ts'
import type { AccountRepository } from '../repository/accountRepository.ts'

export interface AccountServiceDeps {
    accountRepository: AccountRepository
    lock: Lock
    now: () => Date
}

export class AccountService {
    private readonly accountRepository: AccountRepository
    private readonly lock: Lock
    private readonly now: () => Date

    constructor({ accountRepository, lock, now }: AccountServiceDeps) {
        this.accountRepository = accountRepository
        this.lock = lock
        this.now = now
    }

    /** 새 계정을 만든다. 이미 사용 중인 메일이면 에러를 낸다. */
    create(email: string): AccountResult {
        return this.lock.run(() => {
            const account = Account.create(email, this.timestamp())
            this.assertEmailUnique(account.email)
            return toAccountResult(this.accountRepository.insert(account))
        })
    }

    /** 번호로 찾는다. 없거나 삭제됐으면 null. */
    findByNum(accountNum: number): AccountResult | null {
        return this.toResult(this.accountRepository.findByNum(accountNum))
    }

    /** 메일로 찾는다(대소문자 무시). 없거나 삭제됐으면 null. */
    findByEmail(email: string): AccountResult | null {
        return this.toResult(this.accountRepository.findByEmail(email.trim().toLowerCase()))
    }

    /** Google 계정 고유 ID(sub)로 찾는다. 없거나 삭제됐으면 null. */
    findBySub(sub: string): AccountResult | null {
        return this.toResult(this.accountRepository.findBySub(sub.trim()))
    }

    /** 첫 로그인 때 sub를 저장한다. 이미 저장돼 있으면 에러를 낸다. */
    saveSub(accountNum: number, sub: string): AccountResult {
        return this.lock.run(() => {
            const account = this.getActive(accountNum)
            account.saveSub(sub, this.timestamp())
            this.assertSubUnique(account.sub)
            this.accountRepository.update(account)
            return toAccountResult(account)
        })
    }

    /** 행은 남기고 삭제 상태로 바꾼다. */
    softDelete(accountNum: number): AccountResult {
        return this.lock.run(() => {
            const account = this.getActive(accountNum)
            account.softDelete(this.timestamp())
            this.accountRepository.update(account)
            return toAccountResult(account)
        })
    }

    /** 삭제된 계정을 되살린다. 그 사이 중복이 생겼으면 에러를 낸다. */
    restore(accountNum: number): AccountResult {
        return this.lock.run(() => {
            const account = this.getWithDeleted(accountNum)
            account.restore(this.timestamp())
            this.assertEmailUnique(account.email)
            this.assertSubUnique(account.sub)
            this.accountRepository.update(account)
            return toAccountResult(account)
        })
    }

    /** 삭제된 계정까지 포함해 가져온다. 없으면 에러를 낸다. */
    private getWithDeleted(accountNum: number): Account {
        const account = this.accountRepository.findByNumWithDeleted(accountNum)
        if (!account) {
            throw new DomainError(`계정이 없습니다: ${accountNum}`)
        }
        return account
    }

    /** 삭제되지 않은 계정을 가져온다. 없거나 삭제됐으면 에러를 낸다. */
    private getActive(accountNum: number): Account {
        const account = this.getWithDeleted(accountNum)
        if (!account.isActive()) {
            throw new DomainError(`삭제된 계정입니다: ${accountNum}`)
        }
        return account
    }

    /** 이미 사용 중인 메일이면 에러를 낸다. */
    private assertEmailUnique(email: string): void {
        if (this.accountRepository.findByEmail(email)) {
            throw new DomainError(`이미 사용 중인 email입니다: ${email}`)
        }
    }

    /** 이미 다른 계정에 연결된 sub면 에러를 낸다. */
    private assertSubUnique(sub: string): void {
        if (this.accountRepository.findBySub(sub)) {
            throw new DomainError('이미 다른 계정에 연결된 sub입니다')
        }
    }

    private toResult(account: Account | null): AccountResult | null {
        return account && toAccountResult(account)
    }

    /** 현재 시각 문자열. */
    private timestamp(): string {
        return formatDateTime(this.now())
    }
}
