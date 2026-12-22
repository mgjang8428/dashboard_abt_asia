import { describe, expect, it } from 'vitest'
import { User } from '../../../../../src/domain/user/entity/user.ts'
import { USER_HEADERS, UserMapper } from '../../../../../src/domain/user/repository/mapper/userMapper.ts'

const timestamps = {
    created_at: '2026-12-22T10:00:00+09:00',
    updated_at: '2026-12-22T10:00:00+09:00',
    deleted_at: '',
} as const

describe('userMapper', () => {
    const mapper = new UserMapper()

    it('사용자의 빈 account_num은 null, 사번 앞자리 0은 그대로다', () => {
        const user = new User({
            user_num: 1, account_num: null, employee_no: '05001', name: '홍길동', english_name: 'Gil',
            corporation: '㈜ 에이비티아시아', work_location: '역삼', team: '', part: '', position: '',
            job: '', employment_type: '정규직', group_joined_on: '2005-03-02', ...timestamps,
        })
        const record = mapper.toRecord(user)

        expect(Object.keys(record).sort()).toEqual([...USER_HEADERS].sort())
        expect(record.account_num).toBe('')
        expect(mapper.toEntity(record)).toEqual(user)
    })
})
