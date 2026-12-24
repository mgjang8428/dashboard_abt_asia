import type { InvalidRow, RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Employee } from '../entity/employee.ts'
import { EMPLOYEE_COLUMNS, type EmployeeMapper } from './mapper/employeeMapper.ts'

export interface EmployeeRepositoryDeps {
    employeeSheet: SheetClient
    employeeMapper: EmployeeMapper
    rowReader: RowReader
}

export class EmployeeRepository {
    private readonly employeeSheet: SheetClient
    private readonly employeeMapper: EmployeeMapper
    private readonly rowReader: RowReader

    constructor({ employeeSheet, employeeMapper, rowReader }: EmployeeRepositoryDeps) {
        this.employeeSheet = employeeSheet
        this.employeeMapper = employeeMapper
        this.rowReader = rowReader
    }

    /** 다음 번호를 매겨 저장하고, 번호가 붙은 결과를 반환한다. */
    insert(employee: Employee): Employee {
        return this.employeeMapper.toEntity(this.employeeSheet.insert(EMPLOYEE_COLUMNS.employee_id, this.employeeMapper.toRecord(employee)))
    }

    /** 삭제되지 않은 직원을 모두 찾는다. */
    findAll(): Employee[] {
        return this.findAllWithDeleted().filter((employee) => employee.isActive())
    }

    /** 번호로 찾는다. 없거나 삭제됐으면 null. */
    findById(employeeId: number): Employee | null {
        return this.findActive((employee) => employee.employee_id === employeeId)
    }

    /** 삭제된 직원까지 포함해 번호로 찾는다. 없으면 null. */
    findByIdWithDeleted(employeeId: number): Employee | null {
        return this.findAllWithDeleted().find((employee) => employee.employee_id === employeeId) ?? null
    }

    /** 사번으로 찾는다. 없거나 삭제됐으면 null. */
    findByEmployeeNo(employeeNo: string): Employee | null {
        return employeeNo === '' ? null : this.findActive((employee) => employee.employee_no === employeeNo)
    }

    /** 번호 칸이 잘못돼 읽을 수 없는 행을 찾는다. 다른 조회에서는 이 행을 건너뛴다. */
    findInvalidRows(): InvalidRow[] {
        return this.readRows().invalidRows
    }

    /** 번호가 같은 행을 덮어쓴다. */
    update(employee: Employee): void {
        this.employeeSheet.update(EMPLOYEE_COLUMNS.employee_id, this.employeeMapper.toRecord(employee))
    }

    /** 삭제된 직원까지 포함해 모두 읽는다. */
    private findAllWithDeleted(): Employee[] {
        return this.readRows().entities
    }

    /** 탭을 읽어 엔티티와 읽을 수 없는 행으로 나눈다. */
    private readRows() {
        return this.rowReader.read(this.employeeSheet.read(), (record) => this.employeeMapper.toEntity(record))
    }

    /** 삭제되지 않은 직원 중 조건에 맞는 첫 번째를 찾는다. */
    private findActive(match: (employee: Employee) => boolean): Employee | null {
        return this.findAll().find(match) ?? null
    }
}
