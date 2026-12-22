import { toNum, type SheetRecord } from '../../../../common/repository/sheetTable.ts'
import { Account } from '../../entity/account.ts'

export const ACCOUNT_HEADERS = [
    'account_num',
    'email',
    'sub',
    'created_at',
    'updated_at',
    'deleted_at',
] as const

export class AccountMapper {
    /** 시트 행을 계정으로 바꾼다. */
    toEntity(record: SheetRecord): Account {
        return new Account({
            account_num: toNum(record.account_num, 'account_num'),
            // 시트에 직접 입력한 메일은 대문자가 섞여 있을 수 있다
            email: record.email.toLowerCase(),
            sub: record.sub,
            created_at: record.created_at,
            updated_at: record.updated_at,
            deleted_at: record.deleted_at,
        })
    }

    /** 계정을 시트 행으로 바꾼다. 새 계정은 account_num을 비워 둔다. */
    toRecord(account: Account): SheetRecord {
        return {
            account_num: account.account_num === null ? '' : String(account.account_num),
            email: account.email,
            sub: account.sub,
            created_at: account.created_at,
            updated_at: account.updated_at,
            deleted_at: account.deleted_at,
        }
    }
}
