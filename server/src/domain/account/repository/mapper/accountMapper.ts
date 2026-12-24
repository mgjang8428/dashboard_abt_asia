import type { Fields } from '../../../../common/fields.ts'
import { toNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { Account } from '../../entity/account.ts'

/** 엔티티의 값 이름 → `직원_계정` 탭의 열 이름. */
export const ACCOUNT_COLUMNS = {
    account_id: '계정_id',
    employee_id: '직원_id',
    email: '이메일',
    sub: 'sub',
    status: '상태',
    role_id: '권한_id',
    created_at: '등록시각',
    updated_at: '수정시각',
    deleted_at: '삭제시각',
} as const satisfies Record<keyof Fields<Account>, string>

export const ACCOUNT_HEADERS = Object.values(ACCOUNT_COLUMNS)

const ACTIVE_TEXT = '활성'
const BLOCKED_TEXT = '차단'

export class AccountMapper {
    /** 시트 행을 계정으로 바꾼다. */
    toEntity(record: SheetRecord): Account {
        return new Account({
            account_id: toNum(record[ACCOUNT_COLUMNS.account_id], ACCOUNT_COLUMNS.account_id),
            employee_id: toNum(record[ACCOUNT_COLUMNS.employee_id], ACCOUNT_COLUMNS.employee_id),
            // 시트에 직접 입력한 메일은 대문자가 섞여 있을 수 있다
            email: record[ACCOUNT_COLUMNS.email].toLowerCase(),
            sub: record[ACCOUNT_COLUMNS.sub],
            // 비어 있거나 잘못 적은 값으로 로그인이 열리지 않도록 '활성'이 아니면 모두 차단으로 본다
            status: record[ACCOUNT_COLUMNS.status].normalize('NFC') === ACTIVE_TEXT ? 'ACTIVE' : 'BLOCKED',
            role_id: toNum(record[ACCOUNT_COLUMNS.role_id], ACCOUNT_COLUMNS.role_id),
            created_at: record[ACCOUNT_COLUMNS.created_at],
            updated_at: record[ACCOUNT_COLUMNS.updated_at],
            deleted_at: record[ACCOUNT_COLUMNS.deleted_at],
        })
    }

    /** 계정을 시트 행으로 바꾼다. 새 계정은 번호를 비워 둔다. */
    toRecord(account: Account): SheetRecord {
        return {
            [ACCOUNT_COLUMNS.account_id]: account.account_id === null ? '' : String(account.account_id),
            [ACCOUNT_COLUMNS.employee_id]: String(account.employee_id),
            [ACCOUNT_COLUMNS.email]: account.email,
            [ACCOUNT_COLUMNS.sub]: account.sub,
            [ACCOUNT_COLUMNS.status]: account.status === 'ACTIVE' ? ACTIVE_TEXT : BLOCKED_TEXT,
            [ACCOUNT_COLUMNS.role_id]: String(account.role_id),
            [ACCOUNT_COLUMNS.created_at]: account.created_at,
            [ACCOUNT_COLUMNS.updated_at]: account.updated_at,
            [ACCOUNT_COLUMNS.deleted_at]: account.deleted_at,
        }
    }
}
