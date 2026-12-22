import { toNum, type SheetRecord } from '../../../../common/repository/sheetTable.ts'
import { User } from '../../entity/user.ts'

export const USER_HEADERS = [
    'user_num',
    'account_num',
    'employee_no',
    'name',
    'english_name',
    'corporation',
    'work_location',
    'team',
    'part',
    'position',
    'job',
    'employment_type',
    'group_joined_on',
    'created_at',
    'updated_at',
    'deleted_at',
] as const

export class UserMapper {
    /** 시트 행을 사용자로 바꾼다. */
    toEntity(record: SheetRecord): User {
        return new User({
            user_num: toNum(record.user_num, 'user_num'),
            account_num: record.account_num === '' ? null : toNum(record.account_num, 'account_num'),
            employee_no: record.employee_no,
            name: record.name,
            english_name: record.english_name,
            corporation: record.corporation,
            work_location: record.work_location,
            team: record.team,
            part: record.part,
            position: record.position,
            job: record.job,
            employment_type: record.employment_type,
            group_joined_on: record.group_joined_on,
            created_at: record.created_at,
            updated_at: record.updated_at,
            deleted_at: record.deleted_at,
        })
    }

    /** 사용자를 시트 행으로 바꾼다. 새 사용자는 user_num을 비워 둔다. */
    toRecord(user: User): SheetRecord {
        return {
            user_num: user.user_num === null ? '' : String(user.user_num),
            account_num: user.account_num === null ? '' : String(user.account_num),
            employee_no: user.employee_no,
            name: user.name,
            english_name: user.english_name,
            corporation: user.corporation,
            work_location: user.work_location,
            team: user.team,
            part: user.part,
            position: user.position,
            job: user.job,
            employment_type: user.employment_type,
            group_joined_on: user.group_joined_on,
            created_at: user.created_at,
            updated_at: user.updated_at,
            deleted_at: user.deleted_at,
        }
    }
}
