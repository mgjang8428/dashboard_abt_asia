import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import { toInvalidRowsMessage } from '../../../common/sheet/rowReader.ts'
import { toEmployeeResult, type CreateEmployeeCommand, type UpdateEmployeeCommand, type EmployeeResult } from '../dto/employeeDto.ts'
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

    /** 새 직원을 만든다. 이름이 없거나 사번이 중복이면 에러를 낸다. */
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
