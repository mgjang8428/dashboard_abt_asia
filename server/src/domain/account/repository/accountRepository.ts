import type { InvalidRow, RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import { toReadableNum } from '../../../common/sheet/sheetFormat.ts'
import type { Account } from '../entity/account.ts'
import { ACCOUNT_COLUMNS, type AccountMapper } from './mapper/accountMapper.ts'

/** 번호 칸이 잘못돼 읽을 수 없는 행과, 누구의 행인지 알 수 있는 값. */
export interface InvalidAccountRow extends InvalidRow {
    /** 계정_id를 읽을 수 없으면 null. */
    account_id: number | null
    /** 직원_id도 읽을 수 없으면 null. */
    employee_id: number | null
    email: string
}

/** 초기화할 계정을 고르는 데 필요한 탭 전체. */
export interface AccountRows {
    sheetName: string
    /** 계정 번호의 열 이름. */
    numColumn: string
    /** 삭제된 계정까지 포함한다. */
    rows: { rowNumber: number, account: Account }[]
    invalidRows: InvalidRow[]
}

export interface AccountRepositoryDeps {
    accountSheet: SheetClient
    accountMapper: AccountMapper
    rowReader: RowReader
}

export class AccountRepository {
    private readonly accountSheet: SheetClient
    private readonly accountMapper: AccountMapper
    private readonly rowReader: RowReader

    constructor({ accountSheet, accountMapper, rowReader }: AccountRepositoryDeps) {
        this.accountSheet = accountSheet
        this.accountMapper = accountMapper
        this.rowReader = rowReader
    }

    /** 다음 번호를 매겨 저장하고, 번호가 붙은 결과를 반환한다. */
    insert(account: Account): Account {
        return this.accountMapper.toEntity(this.accountSheet.insert(ACCOUNT_COLUMNS.account_id, this.accountMapper.toRecord(account)))
    }

    /** 다음 번호들을 매겨 한 번에 저장한다. */
    insertAll(accounts: readonly Account[]): void {
        this.accountSheet.insertAll(ACCOUNT_COLUMNS.account_id, accounts.map((account) => this.accountMapper.toRecord(account)))
    }

    /** 삭제되지 않은 계정을 모두 찾는다. */
    findAll(): Account[] {
        return this.findAllWithDeleted().filter((account) => account.isActive())
    }

    /** 삭제된 계정까지 모두 찾고, 읽을 수 없는 행도 함께 반환한다. 시트는 한 번만 읽는다. */
    findAllWithInvalidRows(): { accounts: Account[], invalidRows: InvalidAccountRow[] } {
        const { entities, invalidRows } = this.readRows()
        return {
            accounts: entities,
            invalidRows: invalidRows.map((row) => ({
                ...row,
                account_id: toReadableNum(row.record[ACCOUNT_COLUMNS.account_id]),
                employee_id: toReadableNum(row.record[ACCOUNT_COLUMNS.employee_id]),
                email: row.record[ACCOUNT_COLUMNS.email].toLowerCase(),
            })),
        }
    }

    /** 삭제된 계정까지 모두 행 번호와 함께 찾고, 읽을 수 없는 행도 함께 반환한다. 시트는 한 번만 읽는다. */
    findAllWithRowNumbers(): AccountRows {
        const table = this.accountSheet.read()
        const rowNumbers = new Map(table.rows.map(({ rowNumber, record }) => [record, rowNumber]))
        const { entities, invalidRows } = this.rowReader.read(table, (record) => ({
            rowNumber: rowNumbers.get(record)!,
            account: this.accountMapper.toEntity(record),
        }))
        return { sheetName: table.sheetName, numColumn: ACCOUNT_COLUMNS.account_id, rows: entities, invalidRows }
    }

    /** 번호로 찾는다. 없거나 삭제됐으면 null. */
    findById(accountId: number): Account | null {
        return this.findActive((account) => account.account_id === accountId)
    }

    /** 삭제된 계정까지 포함해 번호로 찾는다. 없으면 null. */
    findByIdWithDeleted(accountId: number): Account | null {
        return this.findAllWithDeleted().find((account) => account.account_id === accountId) ?? null
    }

    /** 직원 번호로 찾는다. 없거나 삭제됐으면 null. */
    findByEmployeeId(employeeId: number): Account | null {
        return this.findActive((account) => account.employee_id === employeeId)
    }

    /** 메일로 찾는다. 소문자로 정리된 값을 넘긴다. 없거나 삭제됐으면 null. */
    findByEmail(email: string): Account | null {
        return email === '' ? null : this.findActive((account) => account.email === email)
    }

    /** 삭제된 계정까지 메일로 모두 찾고, 읽을 수 없는 행도 함께 반환한다. 소문자로 정리된 값을 넘긴다. 시트는 한 번만 읽는다. */
    findAllByEmailWithDeleted(email: string): { accounts: Account[], invalidRows: InvalidRow[] } {
        const { entities, invalidRows } = this.readRows()
        return { accounts: entities.filter((account) => account.email === email), invalidRows }
    }

    /** Google 계정 고유 ID(sub)로 찾는다. 없거나 삭제됐으면 null. */
    findBySub(sub: string): Account | null {
        return sub === '' ? null : this.findActive((account) => account.sub === sub)
    }

    /** 번호 칸이 잘못돼 읽을 수 없는 행을 찾는다. 다른 조회에서는 이 행을 건너뛴다. */
    findInvalidRows(): InvalidRow[] {
        return this.readRows().invalidRows
    }

    /** 번호가 같은 행을 덮어쓴다. */
    update(account: Account): void {
        this.accountSheet.update(ACCOUNT_COLUMNS.account_id, this.accountMapper.toRecord(account))
    }

    /** 번호가 같은 행들을 한 번에 덮어쓴다. */
    updateAll(accounts: readonly Account[]): void {
        this.accountSheet.updateAll(ACCOUNT_COLUMNS.account_id, accounts.map((account) => this.accountMapper.toRecord(account)))
    }

    /** 시트에서 행을 실제로 지운다. 초기화에서만 쓴다. */
    deleteRows(rowNumbers: readonly number[], onDeleted: (count: number) => void): void {
        this.accountSheet.deleteRows(rowNumbers, onDeleted)
    }

    /** 마지막으로 매긴 계정 번호를 읽을 수 있는지 확인한다. */
    checkLastNum(): void {
        this.accountSheet.checkLastNum()
    }

    /** 마지막으로 매긴 계정 번호가 탭의 가장 큰 번호보다 작으면 그 번호로 올린다. */
    raiseLastNum(): void {
        this.accountSheet.raiseLastNum(ACCOUNT_COLUMNS.account_id)
    }

    /** 삭제된 계정까지 포함해 모두 읽는다. */
    private findAllWithDeleted(): Account[] {
        return this.readRows().entities
    }

    /** 탭을 읽어 엔티티와 읽을 수 없는 행으로 나눈다. */
    private readRows() {
        return this.rowReader.read(this.accountSheet.read(), (record) => this.accountMapper.toEntity(record))
    }

    /** 삭제되지 않은 계정 중 조건에 맞는 첫 번째를 찾는다. */
    private findActive(match: (account: Account) => boolean): Account | null {
        return this.findAll().find(match) ?? null
    }
}
