import type { InvalidRow, RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Invitation } from '../entity/invitation.ts'
import { INVITATION_COLUMNS, type InvitationMapper } from './mapper/invitationMapper.ts'

/** 초대와 그 초대가 적힌 시트의 행 번호. */
export interface InvitationRow {
    rowNumber: number
    invitation: Invitation
}

/** 초기화할 초대를 고르는 데 필요한 탭 전체. */
export interface InvitationRows {
    sheetName: string
    /** 삭제된 초대까지 포함한다. */
    rows: InvitationRow[]
    invalidRows: InvalidRow[]
}

export interface InvitationRepositoryDeps {
    invitationSheet: SheetClient
    invitationMapper: InvitationMapper
    rowReader: RowReader
}

export class InvitationRepository {
    private readonly invitationSheet: SheetClient
    private readonly invitationMapper: InvitationMapper
    private readonly rowReader: RowReader

    constructor({ invitationSheet, invitationMapper, rowReader }: InvitationRepositoryDeps) {
        this.invitationSheet = invitationSheet
        this.invitationMapper = invitationMapper
        this.rowReader = rowReader
    }

    /** 다음 번호를 매겨 저장하고, 번호가 붙은 결과를 반환한다. */
    insert(invitation: Invitation): Invitation {
        return this.invitationMapper.toEntity(
            this.invitationSheet.insert(INVITATION_COLUMNS.invitation_id, this.invitationMapper.toRecord(invitation)))
    }

    /** 삭제되지 않은 초대를 시트에 적힌 순서대로 모두 읽는다. */
    findAll(): Invitation[] {
        return this.readRows().entities.filter((invitation) => invitation.isActive())
    }

    /** 삭제된 것까지 행 번호와 함께 읽는다. 읽을 수 없는 행은 뺀다. */
    findAllRowsWithDeleted(): InvitationRow[] {
        const table = this.invitationSheet.read()
        return table.rows.flatMap((row) => this.rowReader
            .read({ ...table, rows: [row] }, (record) => this.invitationMapper.toEntity(record))
            .entities.map((invitation) => ({ rowNumber: row.rowNumber, invitation })))
    }

    /** 삭제된 초대까지 모두 행 번호와 함께 찾고, 읽을 수 없는 행도 함께 반환한다. 시트는 한 번만 읽는다. */
    findAllWithRowNumbers(): InvitationRows {
        const table = this.invitationSheet.read()
        const rowNumbers = new Map(table.rows.map(({ rowNumber, record }) => [record, rowNumber]))
        const { entities, invalidRows } = this.rowReader.read(table, (record) => ({
            rowNumber: rowNumbers.get(record)!,
            invitation: this.invitationMapper.toEntity(record),
        }))
        return { sheetName: table.sheetName, rows: entities, invalidRows }
    }

    /** 번호 칸이 잘못돼 읽을 수 없는 행을 찾는다. */
    findInvalidRows(): InvalidRow[] {
        return this.readRows().invalidRows
    }

    /**
     * `삭제시각` 칸만 적는다. 시트에 같은 번호가 있을 수 있어 행 번호로 쓴다.
     * 행 번호는 바뀔 수 있으므로 찾기부터 한 잠금 안에서 부른다.
     */
    softDelete({ rowNumber, invitation }: InvitationRow): void {
        this.invitationSheet.updateRow(rowNumber, { [INVITATION_COLUMNS.deleted_at]: invitation.deleted_at })
    }

    /** 시트에서 행을 실제로 지운다. 초기화에서만 쓴다. */
    deleteRows(rowNumbers: readonly number[], onDeleted: (count: number) => void): void {
        this.invitationSheet.deleteRows(rowNumbers, onDeleted)
    }

    /** 탭을 읽어 엔티티와 읽을 수 없는 행으로 나눈다. */
    private readRows() {
        return this.rowReader.read(this.invitationSheet.read(), (record) => this.invitationMapper.toEntity(record))
    }
}
