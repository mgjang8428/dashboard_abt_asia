import type { RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Invitation } from '../entity/invitation.ts'
import type { InvitationMapper } from './mapper/invitationMapper.ts'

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

    /** 삭제되지 않은 초대를 시트에 적힌 순서대로 모두 읽는다. */
    findAll(): Invitation[] {
        return this.rowReader.read(this.invitationSheet.read(), (record) => this.invitationMapper.toEntity(record)).entities
            .filter((invitation) => invitation.isActive())
    }
}
