import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import { toInvalidRowsMessage } from '../../../common/sheet/rowReader.ts'
import type { EmployeeResult } from '../../employee/dto/employeeDto.ts'
import type { EmployeeService } from '../../employee/service/employeeService.ts'
import type { RoleService } from '../../role/service/roleService.ts'
import {
    toAccountResult,
    type AccountResetSnapshotResult,
    type AccountResult,
    type AccountSnapshotResult,
    type ChangeRoleCommand,
    type ChangeStatusCommand,
    type CreateAccountCommand,
    type CreateCustomUserCommand,
    type DeleteCustomUserCommand,
    type EmailAccountsResult,
    type SyncAccountChange,
    type SyncAccountCommand,
    type UpdateCustomUserCommand,
    type UserResult,
} from '../dto/accountDto.ts'
import { Account, type AccountStatus } from '../entity/account.ts'
import type { AccountRepository } from '../repository/accountRepository.ts'

/** 로그에 적는 상태 이름. */
const STATUS_LABELS: Record<AccountStatus, string> = { ACTIVE: '활성', BLOCKED: '차단' }

/** 사용자 정보 수정 로그에 적는 직원 항목 이름. */
const PROFILE_LABELS = { name: '성명', corporation: '법인명', team: '팀', part: '파트' } as const

export interface AccountServiceDeps {
    accountRepository: AccountRepository
    employeeService: EmployeeService
    roleService: RoleService
    lock: Lock
    now: () => Date
    logger: Logger
}

export class AccountService {
    private readonly accountRepository: AccountRepository
    private readonly employeeService: EmployeeService
    private readonly roleService: RoleService
    private readonly lock: Lock
    private readonly now: () => Date
    private readonly logger: Logger

    constructor({ accountRepository, employeeService, roleService, lock, now, logger }: AccountServiceDeps) {
        this.accountRepository = accountRepository
        this.employeeService = employeeService
        this.roleService = roleService
        this.lock = lock
        this.now = now
        this.logger = logger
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

    /** 임의 사용자의 직원과 계정을 함께 만든다. 잘못된 값이면 둘 다 만들지 않는다. */
    createCustomUser({ email, role_id, requester_id, ...profile }: CreateCustomUserCommand): UserResult {
        const user = this.runAsAdmin(requester_id, () => {
            // 직원만 남지 않도록 계정에 넣을 값을 먼저 모두 확인한다
            const normalizedEmail = Account.normalizeEmail(email)
            this.assertEmailUnique(normalizedEmail)
            this.assertRoleExists(role_id)
            this.assertNamePresent(profile.name)
            const employee = this.employeeService.create({
                ...profile, employee_no: '', joined_on: '', english_nickname: '', position: '', job: '', category: '',
            })
            const account = Account.create({ employee_id: employee.employee_id, email: normalizedEmail, role_id }, this.timestamp())
            return { account: toAccountResult(this.accountRepository.insert(account)), employee }
        })
        this.logger.info(`사용자 등록: 계정 ${user.account.account_id}번`)
        return user
    }

    /** 삭제되지 않은 사용자를 모두 찾는다. 직원이 삭제된 계정은 뺀다. */
    findAllUsers(): UserResult[] {
        const employees = new Map(this.employeeService.findAll().map((employee) => [employee.employee_id, employee]))
        return this.accountRepository.findAll().flatMap((account) => {
            const employee = employees.get(account.employee_id)
            return employee ? [{ account: toAccountResult(account), employee }] : []
        })
    }

    /** 삭제되지 않은 계정을 모두 찾는다. */
    findAll(): AccountResult[] {
        return this.accountRepository.findAll().map(toAccountResult)
    }

    /** 메일이 같은 계정을 삭제된 계정까지 찾는다. 저장하는 형식(소문자)의 메일을 넘긴다. */
    findByEmailWithDeleted(email: string): EmailAccountsResult {
        const { accounts, invalidRows } = this.accountRepository.findAllByEmailWithDeleted(email)
        return {
            accounts: accounts.map(toAccountResult),
            invalid_rows_message: invalidRows.length > 0 ? toInvalidRowsMessage(invalidRows) : null,
        }
    }

    /**
     * 동기화가 비교할 계정을 삭제된 계정까지 한 번에 읽는다.
     * 요청한 사람이 아직 활성 관리자가 아니면 에러를 낸다. 저장까지 같은 잠금 안에서 부른다.
     */
    findAllForSync(requesterId: number): AccountSnapshotResult {
        return this.runAsAdmin(requesterId, () => this.findAllForPreview())
    }

    /**
     * 동기화의 사전 비교가 쓸 계정을 삭제된 계정까지 한 번에 읽는다. 저장하지 않으므로 잠금을 잡지 않는다.
     * 요청한 사람이 관리자인지는 부르기 전에 확인돼 있어야 한다.
     */
    findAllForPreview(): AccountSnapshotResult {
        const { accounts, invalidRows } = this.accountRepository.findAllWithInvalidRows()
        return {
            accounts: accounts.map(toAccountResult),
            invalid_rows: invalidRows.map(({ sheetName, rowNumber, column, account_id, employee_id, email }) => ({
                sheet_name: sheetName, row_number: rowNumber, column, account_id, employee_id, email,
            })),
        }
    }

    /**
     * 초기화가 지울 계정을 고를 수 있게 삭제된 계정까지 한 번에 읽는다.
     * 요청한 사람이 아직 활성 관리자가 아니면 에러를 낸다. 지우기까지 같은 잠금 안에서 부른다.
     */
    findAllForReset(requesterId: number): AccountResetSnapshotResult {
        return this.runAsAdmin(requesterId, () => this.findAllForResetPreview())
    }

    /**
     * 초기화로 지워질 수를 미리 셀 때 쓸 계정을 삭제된 계정까지 한 번에 읽는다. 지우지 않으므로 잠금을 잡지 않는다.
     * 요청한 사람이 관리자인지는 부르기 전에 확인돼 있어야 한다.
     */
    findAllForResetPreview(): AccountResetSnapshotResult {
        const { sheetName, numColumn, rows, invalidRows } = this.accountRepository.findAllWithRowNumbers()
        const counts = new Map<number, number>()
        for (const { account } of rows) {
            counts.set(account.account_id!, (counts.get(account.account_id!) ?? 0) + 1)
        }
        const duplicated = rows.filter(({ account }) => counts.get(account.account_id!)! > 1)
        return {
            accounts: rows.map(({ rowNumber, account }) => ({
                row_number: rowNumber, account_id: account.account_id!, employee_id: account.employee_id,
            })),
            invalid_places: [
                ...invalidRows.map(({ rowNumber, column }) => ({ sheet_name: sheetName, row_number: rowNumber, column })),
                ...duplicated.map(({ rowNumber }) => ({ sheet_name: sheetName, row_number: rowNumber, column: numColumn })),
            ],
        }
    }

    /** 저장할 수 있는 형식의 메일(소문자)로 바꾼다. 비어 있거나 메일 형식이 아니면 null. */
    toValidEmail(email: string): string | null {
        try {
            return Account.normalizeEmail(email)
        } catch (error) {
            if (error instanceof DomainError) {
                return null
            }
            throw error
        }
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

    /**
     * 동기화 결과를 한 번에 저장한다. 바꿀 것이 없으면 시트를 건드리지 않는다.
     * 메일 중복처럼 다른 행과 비교하는 규칙은 부르는 동기화가 확인한 뒤 넘긴다.
     */
    syncAll({ creates, changes }: SyncAccountCommand): void {
        if (creates.length === 0 && changes.length === 0) {
            return
        }
        this.lock.run(() => {
            const at = this.timestamp()
            const created = creates.map((command) => Account.create(command, at))
            const changed = this.applyChanges(changes, at)
            // 새 계정이 넘겨받는 메일을 기존 계정에서 먼저 비운다. 반대 순서로 끊기면 그 메일의 로그인이 기존 계정에 연결된다
            this.accountRepository.updateAll(changed)
            this.accountRepository.insertAll(created)
        })
    }

    /** 임의 사용자의 정보를 바꾼다. 로그인한 적이 있으면 메일은 바꿀 수 없다. 바뀐 탭만 저장한다. */
    updateCustomUser({ account_id, email, name, corporation, team, part, requester_id }: UpdateCustomUserCommand): UserResult {
        const { user, changed } = this.runAsAdmin(requester_id, () => {
            const { account, employee } = this.getCustomUser(account_id)
            const emailChanged = account.changeEmail(email, this.timestamp())
            if (emailChanged) {
                this.assertEmailUnique(account.email)
            }
            this.assertNamePresent(name)
            // 직원 값이 잘못되면 여기서 에러가 나므로, 계정은 그 뒤에 저장한다
            const updated = this.employeeService.update(employee.employee_id, { name, corporation, team, part })
            if (emailChanged) {
                this.accountRepository.update(account)
            }
            const fields = Object.keys(PROFILE_LABELS) as (keyof typeof PROFILE_LABELS)[]
            const changed: string[] = fields.filter((field) => employee[field] !== updated[field]).map((field) => PROFILE_LABELS[field])
            if (emailChanged) {
                changed.push('메일')
            }
            return { user: { account: toAccountResult(account), employee: updated }, changed }
        })
        if (changed.length > 0) {
            this.logger.info(`사용자 수정: 계정 ${account_id}번, ${changed.join(', ')}`)
        }
        return user
    }

    /** 상태를 바꾼다. 자기 자신은 바꿀 수 없다. 이미 같은 상태면 저장하지 않는다. */
    changeStatus({ account_id, status, requester_id }: ChangeStatusCommand): UserResult {
        this.assertNotSelf(account_id, requester_id, '자기 자신의 상태는 바꿀 수 없습니다')
        return this.changeUser(account_id, requester_id, (account) => {
            const previous = account.status
            return account.changeStatus(status, this.timestamp())
                ? `상태 변경: 계정 ${account_id}번, ${STATUS_LABELS[previous]} → ${STATUS_LABELS[status]}`
                : null
        })
    }

    /** 권한을 바꾼다. 자기 자신은 바꿀 수 없고, 없는 권한이면 에러를 낸다. 이미 같은 권한이면 저장하지 않는다. */
    changeRole({ account_id, role_id, requester_id }: ChangeRoleCommand): UserResult {
        this.assertNotSelf(account_id, requester_id, '자기 자신의 권한은 바꿀 수 없습니다')
        return this.changeUser(account_id, requester_id, (account) => {
            this.assertRoleExists(role_id)
            const previous = account.role_id
            if (!account.changeRole(role_id, this.timestamp())) {
                return null
            }
            const names = new Map(this.roleService.findAll().map((role) => [role.role_id, role.name]))
            // 이전 권한은 그 사이 삭제됐을 수 있다
            return `권한 변경: 계정 ${account_id}번, ${names.get(previous) ?? '없는 권한'} → ${names.get(role_id)}`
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

    /** 임의 사용자의 계정과 직원을 함께 소프트 삭제한다. 자기 자신은 삭제할 수 없다. */
    softDeleteCustomUser({ account_id, requester_id }: DeleteCustomUserCommand): void {
        this.assertNotSelf(account_id, requester_id, '자기 자신은 삭제할 수 없습니다')
        this.runAsAdmin(requester_id, () => {
            const { employee } = this.getCustomUser(account_id)
            // 도중에 끊겨도 접근은 막히도록 계정부터 삭제한다
            this.softDelete(account_id)
            this.employeeService.softDelete(employee.employee_id)
        })
        this.logger.info(`사용자 삭제: 계정 ${account_id}번`)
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

    /** 초기화에서만 쓴다. 지우기 전에 마지막 계정 번호를 읽을 수 있는지 확인한다. 읽을 수 없으면 에러를 낸다. */
    checkLastNum(): void {
        this.lock.run(() => this.accountRepository.checkLastNum())
    }

    /**
     * 초기화에서만 쓴다. findAllForReset과 같은 잠금 안에서 읽은 행 번호의 계정을 시트에서 실제로 지운다.
     * 지운 수는 지울 때마다 onDeleted에 넘긴다.
     * 로그인 토큰이 계정 번호로 사람을 찾으므로, 지운 번호를 다시 쓰지 않게 마지막 번호를 먼저 맞춘다.
     */
    deleteForReset(rowNumbers: readonly number[], onDeleted: (count: number) => void): void {
        this.lock.run(() => {
            this.accountRepository.raiseLastNum()
            this.accountRepository.deleteRows(rowNumbers, onDeleted)
        })
    }

    /** 저장된 계정을 읽어 바꿀 값을 적용한다. 저장은 하지 않는다. */
    private applyChanges(changes: readonly SyncAccountChange[], at: string): Account[] {
        if (changes.length === 0) {
            return []
        }
        const accounts = new Map(this.accountRepository.findAllWithInvalidRows().accounts.map((account) => [account.account_id, account]))
        return changes.map(({ account_id, action, block, email }) => {
            const account = accounts.get(account_id)
            if (!account) {
                throw new DomainError(`계정이 없습니다: ${account_id}`)
            }
            if (email !== undefined) {
                account.syncEmail(email, at)
            }
            if (block) {
                account.changeStatus('BLOCKED', at)
            }
            if (action === 'RESTORE') {
                account.restore(at)
            } else if (action === 'DELETE') {
                account.softDelete(at)
            }
            return account
        })
    }

    /**
     * 잠금 안에서 요청한 사람이 아직 활성 관리자인지 다시 확인하고 실행한다.
     * 잠금을 기다리는 동안 차단되거나 권한을 잃을 수 있다. 확인하지 않으면 두 관리자가 동시에 서로를 차단해 관리자가 아무도 없게 된다.
     */
    private runAsAdmin<T>(requesterId: number, task: () => T): T {
        return this.lock.run(() => {
            const requester = this.accountRepository.findById(requesterId)
            if (!requester || requester.status !== 'ACTIVE' || !requester.isAdmin()) {
                this.logger.warn('관리자 API 접근 거부')
                throw new ForbiddenError('관리자만 사용할 수 있습니다')
            }
            return task()
        })
    }

    /** 삭제되지 않은 사용자의 계정을 바꾼다. change는 남길 로그를 반환하고, 바꾼 것이 없어 null이면 저장하지 않는다. */
    private changeUser(accountId: number, requesterId: number, change: (account: Account) => string | null): UserResult {
        const { user, message } = this.runAsAdmin(requesterId, () => {
            const { account, employee } = this.getUser(accountId)
            const message = change(account)
            if (message) {
                this.accountRepository.update(account)
            }
            return { user: { account: toAccountResult(account), employee }, message }
        })
        if (message) {
            this.logger.info(message)
        }
        return user
    }

    /** 임의 사용자의 계정과 직원을 가져온다. 사번이 있는 직원이면 에러를 낸다. */
    private getCustomUser(accountId: number): { account: Account, employee: EmployeeResult } {
        const user = this.getUser(accountId)
        if (!user.employee.is_custom) {
            throw new DomainError('사번이 있는 직원의 정보는 바꾸거나 삭제할 수 없습니다')
        }
        return user
    }

    /** 삭제되지 않은 사용자의 계정과 직원을 가져온다. 계정이나 직원이 없거나 삭제됐으면 에러를 낸다. */
    private getUser(accountId: number): { account: Account, employee: EmployeeResult } {
        const account = this.getActive(accountId)
        const employee = this.employeeService.findById(account.employee_id)
        if (!employee) {
            throw new DomainError(`삭제된 사용자입니다: ${accountId}`)
        }
        return { account, employee }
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

    /** 관리자가 자기 자신을 바꾸거나 삭제하려고 하면 에러를 낸다. 관리자가 아무도 없게 되는 것을 막는다. */
    private assertNotSelf(accountId: number, requesterId: number, message: string): void {
        if (accountId === requesterId) {
            throw new DomainError(message)
        }
    }

    /** 사용자 관리에서는 임의 사용자도 성명이 필수다. 직원 엔티티는 임의 사용자의 빈 성명을 허용하므로 여기서 확인한다. */
    private assertNamePresent(name: string): void {
        if (name.trim() === '') {
            throw new DomainError('성명은 필수입니다')
        }
    }

    /** 없거나 삭제된 권한이면 에러를 낸다. */
    private assertRoleExists(roleId: number): void {
        if (!this.roleService.findById(roleId)) {
            throw new DomainError(`없는 권한입니다: ${roleId}`)
        }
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

    /** 이미 사용 중인 메일이면 에러를 낸다. 읽을 수 없는 행이 있으면 그 행의 메일과 겹치는지 알 수 없으므로 에러를 낸다. */
    private assertEmailUnique(email: string): void {
        const invalidRows = this.accountRepository.findInvalidRows()
        if (invalidRows.length > 0) {
            throw new DomainError(toInvalidRowsMessage(invalidRows))
        }
        if (this.accountRepository.findByEmail(email)) {
            throw new DomainError(`이미 사용 중인 메일입니다: ${email}`)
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
