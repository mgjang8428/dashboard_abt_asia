import { describe, expect, it } from 'vitest'
import { Account } from '../../../../../src/domain/account/entity/account.ts'
import { ACCOUNT_HEADERS, AccountMapper } from '../../../../../src/domain/account/repository/mapper/accountMapper.ts'

const timestamps = {
    created_at: '2026-12-22T10:00:00+09:00',
    updated_at: '2026-12-22T10:00:00+09:00',
    deleted_at: '',
} as const

describe('accountMapper', () => {
    const mapper = new AccountMapper()

    it('계정을 시트 값으로 바꿨다가 되돌리면 같은 값이다', () => {
        const account = new Account({ account_num: 3, email: 'a@example.com', sub: '', ...timestamps })
        const record = mapper.toRecord(account)

        expect(Object.keys(record).sort()).toEqual([...ACCOUNT_HEADERS].sort())
        expect(mapper.toEntity(record)).toEqual(account)
    })

    it('시트의 각 열은 같은 이름의 값이다', () => {
        const record = {
            account_num: '3', email: 'a@example.com', sub: 'google-sub-1', created_at: '2026-12-22T10:00:00+09:00',
            updated_at: '2026-12-22T10:01:00+09:00', deleted_at: '2026-12-22T10:02:00+09:00',
        }
        const account = mapper.toEntity(record)

        expect({ ...account }).toEqual({ ...record, account_num: 3 })
        expect(mapper.toRecord(account)).toEqual(record)
    })

    it('번호가 숫자가 아니면 에러를 낸다', () => {
        const record = mapper.toRecord(new Account({ account_num: 1, email: 'a@example.com', sub: '', ...timestamps }))

        expect(() => mapper.toEntity({ ...record, account_num: 'abc' })).toThrow('account_num')
    })
})
