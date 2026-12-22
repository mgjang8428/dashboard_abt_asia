import { describe, expect, it } from 'vitest'
import { toUserResult } from '../../../../src/domain/user/dto/userDto.ts'
import { USER_HEADERS, UserMapper } from '../../../../src/domain/user/repository/mapper/userMapper.ts'

describe('toUserResult', () => {
    it('엔티티의 값을 빠짐없이 같은 이름으로 옮긴다', () => {
        const user = new UserMapper().toEntity({
            ...Object.fromEntries(USER_HEADERS.map((header) => [header, `${header} 값`])),
            user_num: '1',
            account_num: '2',
        })

        expect(toUserResult(user)).toEqual({ ...user })
    })
})
