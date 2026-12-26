import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../../src/common/errors.ts'
import { Account } from '../../../../src/domain/account/entity/account.ts'

describe('Account의 동기화용 동작', () => {
    const create = () => Account.create({ employee_id: 1, email: 'a@example.com', role_id: 4, status: 'BLOCKED' }, '처음')

    it('만들 때 상태를 정할 수 있고, 넘기지 않으면 활성이다', () => {
        expect(create().status).toBe('BLOCKED')
        expect(Account.create({ employee_id: 1, email: 'a@example.com', role_id: 4 }, '처음').status).toBe('ACTIVE')
    })

    it('syncEmail은 sub가 있어도 메일만 바꾼다', () => {
        const account = create()
        account.saveSub('sub-1', '처음')

        expect(account.syncEmail(' B@Example.com ', '나중')).toBe(true)
        expect(account).toMatchObject({ email: 'b@example.com', sub: 'sub-1', updated_at: '나중' })
        expect(account.syncEmail('b@example.com', '더 나중')).toBe(false)
        expect(account.updated_at).toBe('나중')
        expect(() => account.syncEmail('wrong', '더 나중')).toThrow(DomainError)
    })
})
