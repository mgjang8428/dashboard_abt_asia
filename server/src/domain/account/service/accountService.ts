import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { EmployeeService } from '../../employee/service/employeeService.ts'
import { toAccountResult, type AccountResult, type CreateAccountCommand } from '../dto/accountDto.ts'
import { Account } from '../entity/account.ts'
import type { AccountRepository } from '../repository/accountRepository.ts'

export interface AccountServiceDeps {
    accountRepository: AccountRepository
    employeeService: EmployeeService
    lock: Lock
    now: () => Date
}

export class AccountService {
    private readonly accountRepository: AccountRepository
    private readonly employeeService: EmployeeService
    private readonly lock: Lock
    private readonly now: () => Date

    constructor({ accountRepository, employeeService, lock, now }: AccountServiceDeps) {
        this.accountRepository = accountRepository
        this.employeeService = employeeService
        this.lock = lock
        this.now = now
    }

    /** 새 계정을 만든다. 없는 직원이거나, 직원에게 이미 계정이 있거나, 사용 중인 메일이면 에러를 낸다. */
    create(command: CreateAccountCommand): AccountResult {
        return this.lock.run(() => {
            const account = Account.create(command, this.timestamp())
            this.assertEmployeeLinkable(account.employee_id)
            this.assertEmailUnique(account.email)
            return toAccountResult(this.accountRepository.insert(account))
        })
    }

    /** 번호로 찾는다. 없거나 삭제됐으면 null. */
    findById(accountId: number): AccountResult | null {
        return this.toResult(this.accountRepository.findById(accountId))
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
    saveSub(accountId: number, sub: string): AccountResult {
        return this.lock.run(() => {
            const account = this.getActive(accountId)
            account.saveSub(sub, this.timestamp())
            this.assertSubUnique(account.sub)
            this.accountRepository.update(account)
            return toAccountResult(account)
        })
    }

    /** 행은 남기고 삭제 상태로 바꾼다. */
    softDelete(accountId: number): AccountResult {
        return this.lock.run(() => {
            const account = this.getActive(accountId)
            account.softDelete(this.timestamp())
            this.accountRepository.update(account)
            return toAccountResult(account)
        })
    }

    /** 삭제된 계정을 되살린다. 그 사이 직원이 삭제됐거나 중복이 생겼으면 에러를 낸다. */
    restore(accountId: number): AccountResult {
        return this.lock.run(() => {
            const account = this.getWithDeleted(accountId)
            account.restore(this.timestamp())
            this.assertEmployeeLinkable(account.employee_id)
            this.assertEmailUnique(account.email)
            this.assertSubUnique(account.sub)
            this.accountRepository.update(account)
            return toAccountResult(account)
        })
    }

    /** 삭제된 계정까지 포함해 가져온다. 없으면 에러를 낸다. */
    private getWithDeleted(accountId: number): Account {
        const account = this.accountRepository.findByIdWithDeleted(accountId)
        if (!account) {
            throw new DomainError(`계정이 없습니다: ${accountId}`)
        }
        return account
    }

    /** 삭제되지 않은 계정을 가져온다. 없거나 삭제됐으면 에러를 낸다. */
    private getActive(accountId: number): Account {
        const account = this.getWithDeleted(accountId)
        if (!account.isActive()) {
            throw new DomainError(`삭제된 계정입니다: ${accountId}`)
        }
        return account
    }

    /** 직원이 없거나 삭제됐거나, 이미 다른 계정이 있으면 에러를 낸다. */
    private assertEmployeeLinkable(employeeId: number): void {
        if (!this.employeeService.findById(employeeId)) {
            throw new DomainError(`연결할 직원이 없습니다: ${employeeId}`)
        }
        if (this.accountRepository.findByEmployeeId(employeeId)) {
            throw new DomainError(`이미 계정이 있는 직원입니다: ${employeeId}`)
        }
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
