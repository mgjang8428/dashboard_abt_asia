import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import { toInvalidRowsMessage } from '../../../common/sheet/rowReader.ts'
import {
    toEmployeeResult,
    type CreateEmployeeCommand,
    type EmployeeResetSnapshotResult,
    type EmployeeResult,
    type EmployeeSnapshotResult,
    type SyncEmployeeChange,
    type SyncEmployeeCommand,
    type UpdateEmployeeCommand,
} from '../dto/employeeDto.ts'
import { Employee } from '../entity/employee.ts'
import type { EmployeeRepository } from '../repository/employeeRepository.ts'

export interface EmployeeServiceDeps {
    employeeRepository: EmployeeRepository
    lock: Lock
    now: () => Date
}

export class EmployeeService {
    private readonly employeeRepository: EmployeeRepository
    private readonly lock: Lock
    private readonly now: () => Date

    constructor({ employeeRepository, lock, now }: EmployeeServiceDeps) {
        this.employeeRepository = employeeRepository
        this.lock = lock
        this.now = now
    }

    /** 새 직원을 만든다. 사번이 있는데 이름이 없거나 사번이 중복이면 에러를 낸다. */
    create(command: CreateEmployeeCommand): EmployeeResult {
        return this.lock.run(() => {
            const employee = Employee.create(command, this.timestamp())
            this.assertAllRowsReadable()
            this.assertEmployeeNoUnique(employee)
            return toEmployeeResult(this.employeeRepository.insert(employee))
        })
    }

    /** 삭제되지 않은 직원을 모두 찾는다. */
    findAll(): EmployeeResult[] {
        return this.employeeRepository.findAll().map(toEmployeeResult)
    }

    /** 삭제된 직원을 삭제 시각 최신순으로 찾는다. 같으면 사번 순이다. 임의 사용자는 뺀다. */
    findDeleted(): EmployeeResult[] {
        return this.employeeRepository.findDeleted()
            .sort((a, b) => b.deleted_at.localeCompare(a.deleted_at) || a.employee_no.localeCompare(b.employee_no))
            .map(toEmployeeResult)
    }

    /** 동기화가 비교할 직원을 삭제된 직원까지 한 번에 읽는다. */
    findAllForSync(): EmployeeSnapshotResult {
        const { employees, invalidRows } = this.employeeRepository.findAllWithInvalidRows()
        return {
            employees: employees.map(toEmployeeResult),
            invalid_rows: invalidRows.map(({ sheetName, rowNumber, column, employee_no }) => ({
                sheet_name: sheetName, row_number: rowNumber, column, employee_no,
            })),
        }
    }

    /** 초기화가 지울 직원을 고를 수 있게 삭제된 직원까지 한 번에 읽는다. 지울 때는 지우기까지 같은 잠금 안에서 부른다. */
    findAllForReset(): EmployeeResetSnapshotResult {
        const { sheetName, numColumn, rows, invalidRows } = this.employeeRepository.findAllWithRowNumbers()
        const counts = new Map<number, number>()
        for (const { employee } of rows) {
            counts.set(employee.employee_id!, (counts.get(employee.employee_id!) ?? 0) + 1)
        }
        const duplicated = rows.filter(({ employee }) => counts.get(employee.employee_id!)! > 1)
        return {
            employees: rows.map(({ rowNumber, employee }) => ({
                row_number: rowNumber, employee_id: employee.employee_id!, is_custom: employee.isCustom(),
            })),
            invalid_places: [
                ...invalidRows.map(({ rowNumber, column }) => ({ sheet_name: sheetName, row_number: rowNumber, column })),
                ...duplicated.map(({ rowNumber }) => ({ sheet_name: sheetName, row_number: rowNumber, column: numColumn })),
            ],
        }
    }

    /**
     * 동기화 결과를 한 번에 저장하고, 추가한 직원을 creates와 같은 순서로 반환한다. 바꿀 것이 없으면 시트를 건드리지 않는다.
     * 사번 중복처럼 다른 행과 비교하는 규칙은 부르는 동기화가 확인한 뒤 넘긴다.
     */
    syncAll({ creates, changes }: SyncEmployeeCommand): EmployeeResult[] {
        if (creates.length === 0 && changes.length === 0) {
            return []
        }
        return this.lock.run(() => {
            const at = this.timestamp()
            const created = creates.map(({ sync_warning, ...profile }) => {
                const employee = Employee.create(profile, at)
                employee.changeSyncWarning(sync_warning, at)
                return employee
            })
            const changed = this.applyChanges(changes, at)
            const inserted = this.employeeRepository.insertAll(created)
            this.employeeRepository.updateAll(changed)
            return inserted.map(toEmployeeResult)
        })
    }

    /** 번호로 찾는다. 없거나 삭제됐으면 null. */
    findById(employeeId: number): EmployeeResult | null {
        return this.toResult(this.employeeRepository.findById(employeeId))
    }

    /** 넘긴 값만 수정한다. 바뀐 값이 없으면 저장하지 않는다. */
    update(employeeId: number, command: UpdateEmployeeCommand): EmployeeResult {
        return this.lock.run(() => {
            const employee = this.getActive(employeeId)
            if (!employee.update(command, this.timestamp())) {
                return toEmployeeResult(employee)
            }
            this.assertEmployeeNoUnique(employee)
            this.employeeRepository.update(employee)
            return toEmployeeResult(employee)
        })
    }

    /** 행은 남기고 삭제 상태로 바꾼다. */
    softDelete(employeeId: number): EmployeeResult {
        return this.lock.run(() => {
            const employee = this.getActive(employeeId)
            employee.softDelete(this.timestamp())
            this.employeeRepository.update(employee)
            return toEmployeeResult(employee)
        })
    }

    /** 삭제된 직원을 되살린다. 그 사이 사번이 중복됐으면 에러를 낸다. */
    restore(employeeId: number): EmployeeResult {
        return this.lock.run(() => {
            const employee = this.getWithDeleted(employeeId)
            employee.restore(this.timestamp())
            this.assertEmployeeNoUnique(employee)
            this.employeeRepository.update(employee)
            return toEmployeeResult(employee)
        })
    }

    /** 초기화에서만 쓴다. 지우기 전에 마지막 직원 번호를 읽을 수 있는지 확인한다. 읽을 수 없으면 에러를 낸다. */
    checkLastNum(): void {
        this.lock.run(() => this.employeeRepository.checkLastNum())
    }

    /**
     * 초기화에서만 쓴다. findAllForReset과 같은 잠금 안에서 읽은 행 번호의 직원을 시트에서 실제로 지운다.
     * 지운 수는 지울 때마다 onDeleted에 넘긴다.
     */
    deleteForReset(rowNumbers: readonly number[], onDeleted: (count: number) => void): void {
        this.lock.run(() => this.employeeRepository.deleteRows(rowNumbers, onDeleted))
    }

    /**
     * 초기화에서만 쓴다. 다음 직원 번호를 남은 직원의 번호와 referencedIds(남은 계정과 초대가 가리키는 번호) 중
     * 가장 큰 값 다음으로 되돌린다.
     */
    resetLastNum(referencedIds: readonly number[]): void {
        this.lock.run(() => this.employeeRepository.resetLastNum(referencedIds))
    }

    /** 저장된 직원을 읽어 바꿀 값을 적용한다. 저장은 하지 않는다. */
    private applyChanges(changes: readonly SyncEmployeeChange[], at: string): Employee[] {
        if (changes.length === 0) {
            return []
        }
        const employees = new Map(this.employeeRepository.findAllWithInvalidRows().employees.map((employee) => [employee.employee_id, employee]))
        return changes.map(({ employee_id, action, profile, sync_warning }) => {
            const employee = employees.get(employee_id)
            if (!employee) {
                throw new DomainError(`직원이 없습니다: ${employee_id}`)
            }
            // 시트의 성명이 비어 있던 직원도 되살릴 수 있게 값을 먼저 맞춘다
            employee.update(profile ?? {}, at)
            employee.changeSyncWarning(sync_warning, at)
            if (action === 'RESTORE') {
                employee.restore(at)
            } else if (action === 'DELETE') {
                employee.softDelete(at)
            }
            return employee
        })
    }

    /** 삭제된 직원까지 포함해 가져온다. 없으면 에러를 낸다. */
    private getWithDeleted(employeeId: number): Employee {
        const employee = this.employeeRepository.findByIdWithDeleted(employeeId)
        if (!employee) {
            throw new DomainError(`직원이 없습니다: ${employeeId}`)
        }
        return employee
    }

    /** 삭제되지 않은 직원을 가져온다. 없거나 삭제됐으면 에러를 낸다. */
    private getActive(employeeId: number): Employee {
        const employee = this.getWithDeleted(employeeId)
        if (!employee.isActive()) {
            throw new DomainError(`삭제된 직원입니다: ${employeeId}`)
        }
        return employee
    }

    /** 사번을 이미 다른 직원이 쓰고 있으면 에러를 낸다. 자기 자신은 중복으로 보지 않는다. */
    private assertEmployeeNoUnique(employee: Employee): void {
        const sameEmployee = this.employeeRepository.findByEmployeeNo(employee.employee_no)
        if (sameEmployee && sameEmployee.employee_id !== employee.employee_id) {
            throw new DomainError(`이미 사용 중인 사번입니다: ${employee.employee_no}`)
        }
    }

    /** 읽을 수 없는 행이 있으면 번호와 사번이 겹치는지 알 수 없으므로 에러를 낸다. */
    private assertAllRowsReadable(): void {
        const invalidRows = this.employeeRepository.findInvalidRows()
        if (invalidRows.length > 0) {
            throw new DomainError(toInvalidRowsMessage(invalidRows))
        }
    }

    private toResult(employee: Employee | null): EmployeeResult | null {
        return employee && toEmployeeResult(employee)
    }

    /** 현재 시각 문자열. */
    private timestamp(): string {
        return formatDateTime(this.now())
    }
}
