import { DomainError, LockTimeoutError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { SheetPlaceResult } from '../../employee/dto/employeeDto.ts'
import type { EmployeeService } from '../../employee/service/employeeService.ts'
import type { EmployeeResetResult } from '../dto/syncDto.ts'

export interface EmployeeResetServiceDeps {
    employeeService: EmployeeService
    accountService: AccountService
    lock: Lock
    logger: Logger
}

/** 지울 행 번호와, 남는 계정이 가리키는 직원 번호. */
interface Targets {
    employeeRows: number[]
    accountRows: number[]
    keptEmployeeIds: number[]
}

/**
 * 직원 동기화 초기화. 사번이 있는 직원과 그 계정을 시트에서 실제로 지운다. 되돌릴 수 없다.
 * 임의 사용자, 요청한 관리자 본인의 직원과 계정은 남긴다.
 */
export class EmployeeResetService {
    private readonly employeeService: EmployeeService
    private readonly accountService: AccountService
    private readonly lock: Lock
    private readonly logger: Logger

    constructor({ employeeService, accountService, lock, logger }: EmployeeResetServiceDeps) {
        this.employeeService = employeeService
        this.accountService = accountService
        this.lock = lock
        this.logger = logger
    }

    /**
     * 초기화하고 지운 행 수를 반환한다. 동기화와 같은 잠금을 써서 동시에 실행되지 않는다.
     * 잠금을 얻지 못하거나, 번호가 잘못되거나 겹치는 행이 있으면 지우지 않고 DomainError를 낸다.
     * sequences의 마지막 번호를 읽을 수 없어도 지우지 않고 에러를 낸다.
     */
    reset(requesterId: number): EmployeeResetResult {
        const deleted: EmployeeResetResult = { employees: 0, accounts: 0 }
        let deleting = false
        try {
            this.lock.run(() => {
                const { employeeRows, accountRows, keptEmployeeIds } = this.findTargets(requesterId)
                // 모두 지운 뒤에 번호를 맞추지 못하는 일이 없게 먼저 확인한다
                this.employeeService.checkLastNum()
                this.accountService.checkLastNum()
                deleting = true
                // 도중에 끊겨도 접근은 막히도록 계정부터 지운다
                this.accountService.deleteForReset(accountRows, (count) => {
                    deleted.accounts += count
                })
                this.employeeService.deleteForReset(employeeRows, (count) => {
                    deleted.employees += count
                })
                // 직원 행이 없는 계정이 새 직원에게 연결되지 않게, 남는 계정이 가리키는 번호도 피한다
                this.employeeService.resetLastNum(keptEmployeeIds)
            })
        } catch (error) {
            if (deleting) {
                this.logResult('실패', deleted)
            }
            if (error instanceof LockTimeoutError) {
                throw new DomainError(error.message)
            }
            throw error
        }
        this.logResult('성공', deleted)
        return deleted
    }

    /** 요청한 관리자를 다시 확인하고, 두 탭을 모두 읽어 확인한 뒤 지울 행을 고른다. 잠금 안에서 부른다. */
    private findTargets(requesterId: number): Targets {
        const { accounts, invalid_places: accountPlaces } = this.accountService.findAllForReset(requesterId)
        const { employees, invalid_places: employeePlaces } = this.employeeService.findAllForReset()
        this.assertNoInvalidPlaces([...employeePlaces, ...accountPlaces])

        const ownEmployeeId = accounts.find((account) => account.account_id === requesterId)!.employee_id
        const targets = employees.filter((employee) => !employee.is_custom && employee.employee_id !== ownEmployeeId)
        const targetIds = new Set(targets.map((employee) => employee.employee_id))
        return {
            employeeRows: targets.map((employee) => employee.row_number),
            accountRows: accounts.filter((account) => targetIds.has(account.employee_id)).map((account) => account.row_number),
            keptEmployeeIds: accounts.filter((account) => !targetIds.has(account.employee_id)).map((account) => account.employee_id),
        }
    }

    /** 번호로 누구의 행인지 알 수 없으면 에러를 낸다. 메시지에는 탭, 행, 열만 적는다. */
    private assertNoInvalidPlaces(places: readonly SheetPlaceResult[]): void {
        if (places.length === 0) {
            return
        }
        const list = places.map(({ sheet_name, row_number, column }) => `'${sheet_name}' 탭 ${row_number}행의 ${column}`).join(', ')
        throw new DomainError(`번호가 잘못되거나 겹치는 행이 있어 초기화할 수 없습니다. 시트에서 고친 뒤 다시 시도해 주세요: ${list}`)
    }

    /** 시스템 로그에 결과와 건수 한 줄을 남긴다. INFO를 꺼도 남게 WARN이다. 사번, 성명, 메일은 적지 않는다. */
    private logResult(result: '성공' | '실패', { employees, accounts }: EmployeeResetResult): void {
        this.logger.warn(`직원 동기화 초기화 ${result}: 직원 ${employees}, 계정 ${accounts}`)
    }
}
