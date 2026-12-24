import { describe, expect, it } from 'vitest'
import { toAccountResult } from '../../../../src/domain/account/dto/accountDto.ts'
import { ACCOUNT_HEADERS, AccountMapper } from '../../../../src/domain/account/repository/mapper/accountMapper.ts'

describe('toAccountResult', () => {
    it('엔티티의 값을 빠짐없이 같은 이름으로 옮기고 관리자인지 담는다', () => {
        const account = new AccountMapper().toEntity({
            ...Object.fromEntries(ACCOUNT_HEADERS.map((header) => [header, `${header} 값`])),
            계정_id: '1',
            직원_id: '2',
            권한_id: '3',
        })

        expect(toAccountResult(account)).toEqual({ ...account, is_admin: false })
    })
})
