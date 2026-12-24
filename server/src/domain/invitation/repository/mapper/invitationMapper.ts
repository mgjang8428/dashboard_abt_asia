import type { Fields } from '../../../../common/fields.ts'
import { toNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { Invitation } from '../../entity/invitation.ts'

/** 엔티티의 값 이름 → `면접관_초대` 탭의 열 이름. */
export const INVITATION_COLUMNS = {
    invitation_id: '초대_id',
    posting_id: '공고_id',
    participant_id: '참여자_id',
    inviter_id: '초대자_id',
    created_at: '등록시각',
    updated_at: '수정시각',
    deleted_at: '삭제시각',
} as const satisfies Record<keyof Fields<Invitation>, string>

export const INVITATION_HEADERS = Object.values(INVITATION_COLUMNS)

export class InvitationMapper {
    /** 시트 행을 초대로 바꾼다. */
    toEntity(record: SheetRecord): Invitation {
        return new Invitation({
            invitation_id: toNum(record[INVITATION_COLUMNS.invitation_id], INVITATION_COLUMNS.invitation_id),
            posting_id: record[INVITATION_COLUMNS.posting_id],
            participant_id: toNum(record[INVITATION_COLUMNS.participant_id], INVITATION_COLUMNS.participant_id),
            inviter_id: toNum(record[INVITATION_COLUMNS.inviter_id], INVITATION_COLUMNS.inviter_id),
            created_at: record[INVITATION_COLUMNS.created_at],
            updated_at: record[INVITATION_COLUMNS.updated_at],
            deleted_at: record[INVITATION_COLUMNS.deleted_at],
        })
    }

    /** 초대를 시트 행으로 바꾼다. */
    toRecord(invitation: Invitation): SheetRecord {
        return {
            [INVITATION_COLUMNS.invitation_id]: invitation.invitation_id === null ? '' : String(invitation.invitation_id),
            [INVITATION_COLUMNS.posting_id]: invitation.posting_id,
            [INVITATION_COLUMNS.participant_id]: String(invitation.participant_id),
            [INVITATION_COLUMNS.inviter_id]: String(invitation.inviter_id),
            [INVITATION_COLUMNS.created_at]: invitation.created_at,
            [INVITATION_COLUMNS.updated_at]: invitation.updated_at,
            [INVITATION_COLUMNS.deleted_at]: invitation.deleted_at,
        }
    }
}
