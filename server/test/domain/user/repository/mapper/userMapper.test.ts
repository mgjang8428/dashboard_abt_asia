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

    // 왕복 확인만으로는 빈 값끼리 열이 뒤바뀌어도 알 수 없어, 모든 값을 다르게 두고 열마다 확인한다
    it('시트의 각 열은 같은 이름의 값이다', () => {
        const record = {
            user_num: '1', account_num: '2', employee_no: '05001', name: '홍길동', english_name: 'Gil',
            corporation: '법인', work_location: '역삼', team: '팀', part: '파트', position: '직책', job: '직무',
            employment_type: '정규직', group_joined_on: '2005-03-02', created_at: '2026-12-22T10:00:00+09:00',
            updated_at: '2026-12-22T10:01:00+09:00', deleted_at: '2026-12-22T10:02:00+09:00',
        }
        const user = mapper.toEntity(record)

        expect({ ...user }).toEqual({ ...record, user_num: 1, account_num: 2 })
        expect(mapper.toRecord(user)).toEqual(record)
    })
})
