import { describe, expect, it } from 'vitest'
import { toAccountResult } from '../../../../src/domain/account/dto/accountDto.ts'
import { ACCOUNT_HEADERS, AccountMapper } from '../../../../src/domain/account/repository/mapper/accountMapper.ts'

describe('toAccountResult', () => {
    it('엔티티의 값을 빠짐없이 같은 이름으로 옮긴다', () => {
        const account = new AccountMapper().toEntity({
            ...Object.fromEntries(ACCOUNT_HEADERS.map((header) => [header, `${header} 값`])),
            account_num: '1',
        })

        expect(toAccountResult(account)).toEqual({ ...account })
    })
})
