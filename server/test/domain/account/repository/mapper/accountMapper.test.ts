import { describe, expect, it } from 'vitest'
import { ACCOUNT_HEADERS, AccountMapper } from '../../../../../src/domain/account/repository/mapper/accountMapper.ts'

describe('accountMapper', () => {
    const mapper = new AccountMapper()
    const record = {
        계정_id: '3', 직원_id: '5', 이메일: 'a@example.com', sub: 'google-sub-1', 상태: '활성', 권한_id: '3',
        등록시각: '2026-12-22T10:00:00+09:00', 수정시각: '2026-12-22T10:01:00+09:00', 삭제시각: '2026-12-22T10:02:00+09:00',
    }

    it('시트의 각 열을 맞는 값으로 읽고, 되돌리면 같다', () => {
        const account = mapper.toEntity(record)

        expect({ ...account }).toEqual({
            account_id: 3, employee_id: 5, email: 'a@example.com', sub: 'google-sub-1', status: 'ACTIVE', role_id: 3,
            created_at: '2026-12-22T10:00:00+09:00', updated_at: '2026-12-22T10:01:00+09:00', deleted_at: '2026-12-22T10:02:00+09:00',
        })
        expect(mapper.toRecord(account)).toEqual(record)
    })

    it('헤더는 직원_계정 탭의 열과 같다', () => {
        expect(ACCOUNT_HEADERS).toEqual(Object.keys(record))
    })

    it.each(['차단', '', '활성화'])('상태가 활성이 아니면(%j) 차단으로 본다', (status) => {
        const account = mapper.toEntity({ ...record, 상태: status })

        expect(account.status).toBe('BLOCKED')
        expect(mapper.toRecord(account).상태).toBe('차단')
    })

    it.each(['계정_id', '직원_id', '권한_id'])('%s가 숫자가 아니면 에러를 낸다', (column) => {
        expect(() => mapper.toEntity({ ...record, [column]: 'abc' })).toThrow(column)
    })
})
