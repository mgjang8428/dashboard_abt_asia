import type { InvalidRow, RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Employee } from '../entity/employee.ts'
import { EMPLOYEE_COLUMNS, type EmployeeMapper } from './mapper/employeeMapper.ts'

/** 번호 칸이 잘못돼 읽을 수 없는 행과, 누구의 행인지 알 수 있는 값. */
export interface InvalidEmployeeRow extends InvalidRow {
    employee_no: string
}

/** 초기화할 직원을 고르는 데 필요한 탭 전체. */
export interface EmployeeRows {
    sheetName: string
    /** 직원 번호의 열 이름. */
    numColumn: string
    /** 삭제된 직원까지 포함한다. */
    rows: { rowNumber: number, employee: Employee }[]
    invalidRows: InvalidRow[]
}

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

    /** 다음 번호들을 매겨 한 번에 저장하고, 번호가 붙은 결과를 같은 순서로 반환한다. */
    insertAll(employees: readonly Employee[]): Employee[] {
        const records = employees.map((employee) => this.employeeMapper.toRecord(employee))
        return this.employeeSheet.insertAll(EMPLOYEE_COLUMNS.employee_id, records).map((record) => this.employeeMapper.toEntity(record))
    }

    /** 삭제되지 않은 직원을 모두 찾는다. */
    findAll(): Employee[] {
        return this.findAllWithDeleted().filter((employee) => employee.isActive())
    }

    /** 삭제된 직원을 모두 찾는다. 임의 사용자는 뺀다. */
    findDeleted(): Employee[] {
        return this.findAllWithDeleted().filter((employee) => !employee.isActive() && !employee.isCustom())
    }

    /** 삭제된 직원까지 모두 찾고, 읽을 수 없는 행도 함께 반환한다. 시트는 한 번만 읽는다. */
    findAllWithInvalidRows(): { employees: Employee[], invalidRows: InvalidEmployeeRow[] } {
        const { entities, invalidRows } = this.readRows()
        return {
            employees: entities,
            invalidRows: invalidRows.map((row) => ({ ...row, employee_no: row.record[EMPLOYEE_COLUMNS.employee_no] })),
        }
    }

    /** 삭제된 직원까지 모두 행 번호와 함께 찾고, 읽을 수 없는 행도 함께 반환한다. 시트는 한 번만 읽는다. */
    findAllWithRowNumbers(): EmployeeRows {
        const table = this.employeeSheet.read()
        const rowNumbers = new Map(table.rows.map(({ rowNumber, record }) => [record, rowNumber]))
        const { entities, invalidRows } = this.rowReader.read(table, (record) => ({
            rowNumber: rowNumbers.get(record)!,
            employee: this.employeeMapper.toEntity(record),
        }))
        return { sheetName: table.sheetName, numColumn: EMPLOYEE_COLUMNS.employee_id, rows: entities, invalidRows }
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

    /** 번호가 같은 행들을 한 번에 덮어쓴다. */
    updateAll(employees: readonly Employee[]): void {
        this.employeeSheet.updateAll(EMPLOYEE_COLUMNS.employee_id, employees.map((employee) => this.employeeMapper.toRecord(employee)))
    }

    /** 시트에서 행을 실제로 지운다. 초기화에서만 쓴다. */
    deleteRows(rowNumbers: readonly number[], onDeleted: (count: number) => void): void {
        this.employeeSheet.deleteRows(rowNumbers, onDeleted)
    }

    /** 마지막으로 매긴 직원 번호를 읽을 수 있는지 확인한다. */
    checkLastNum(): void {
        this.employeeSheet.checkLastNum()
    }

    /** 마지막으로 매긴 직원 번호를 남은 행의 번호와 referencedIds 중 가장 큰 값으로 바꾼다. */
    resetLastNum(referencedIds: readonly number[]): void {
        this.employeeSheet.resetLastNum(EMPLOYEE_COLUMNS.employee_id, referencedIds)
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
