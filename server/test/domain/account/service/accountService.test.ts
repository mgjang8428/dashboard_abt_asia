import { beforeEach, describe, expect, it } from 'vitest'
import type { Account } from '../../../../src/domain/account/entity/account.ts'
import { DomainError } from '../../../../src/common/errors.ts'
import type { AccountService } from '../../../../src/domain/account/service/accountService.ts'
import type { SheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import { ACCOUNT_COLUMNS } from '../../../../src/domain/account/repository/mapper/accountMapper.ts'
import type { AccountResult } from '../../../../src/domain/account/dto/accountDto.ts'
import type { EmployeeService } from '../../../../src/domain/employee/service/employeeService.ts'
import { createAccount, createTestContainer, insertEmployee, watchLock, type fakeLock } from '../../../support/fakes.ts'

describe('accountService', () => {
    /** 삭제된 행을 포함한 시트의 모든 행. */
    let rows: () => Account[]
    let lock: ReturnType<typeof fakeLock>
    let service: AccountService
    let sheet: SheetClient
    let employeeService: EmployeeService
    /** 새 직원을 만들고 그 직원의 계정을 만든다. */
    let create: (email: string) => AccountResult
    /** 계정이 없는 새 직원의 번호. */
    let newEmployee: () => number

    beforeEach(() => {
        const container = createTestContainer()
        const { accountSheet, accountMapper } = container.cradle
        sheet = accountSheet
        rows = () => accountSheet.read().rows.map((row) => accountMapper.toEntity(row.record))
        lock = container.cradle.lock as ReturnType<typeof fakeLock>
        service = container.cradle.accountService
        employeeService = container.cradle.employeeService
        create = (email) => createAccount(container.cradle, email)
        newEmployee = () => insertEmployee(container.cradle)
    })

    describe('create', () => {
        it('다음 번호, 소문자 메일, 빈 sub, created_at·updated_at을 기록한다', () => {
            const account = create('  Fred@example.com ')

            expect(account).toEqual({
                account_id: 1,
                employee_id: 1,
                email: 'fred@example.com',
                sub: '',
                status: 'ACTIVE',
                role_id: 4,
                created_at: '2026-12-22T10:00:00+09:00',
                updated_at: '2026-12-22T10:00:00+09:00',
                deleted_at: '',
            })
            expect(rows()).toEqual([account])
            expect(lock.count).toBe(1)
        })

        it('번호는 삭제된 행을 포함한 최대값 + 1이다', () => {
            create('a@example.com')
            const second = create('b@example.com')
            service.softDelete(second.account_id)

            expect(create('c@example.com').account_id).toBe(3)
        })

        it('이미 있는 메일(대소문자 무시)이면 에러가 나고 행이 추가되지 않는다', () => {
            create('fred@example.com')

            expect(() => create('FRED@example.com')).toThrow(DomainError)
            expect(rows()).toHaveLength(1)
        })

        it('삭제된 계정의 메일로는 새 계정을 만들 수 있다', () => {
            const old = create('fred@example.com')
            service.softDelete(old.account_id)

            expect(create('fred@example.com').account_id).toBe(2)
        })

        it('빈 메일이면 에러가 난다', () => {
            expect(() => create('  ')).toThrow('email은 필수입니다')
            expect(rows()).toHaveLength(0)
        })
    })

    describe('조회', () => {
        it('메일(대소문자 무시), sub, 번호로 찾고, 삭제된 계정은 나오지 않는다', () => {
            const account = create('fred@example.com')
            const withSub = service.saveSub(account.account_id, 'google-sub-1')

            expect(service.findByEmail('Fred@example.com')).toEqual(withSub)
            expect(service.findBySub('google-sub-1')).toEqual(withSub)
            expect(service.findById(account.account_id)).toEqual(withSub)

            service.softDelete(account.account_id)

            expect(service.findByEmail('fred@example.com')).toBeNull()
            expect(service.findBySub('google-sub-1')).toBeNull()
            expect(service.findById(account.account_id)).toBeNull()
        })

        it('빈 메일이나 빈 sub로는 찾지 않는다', () => {
            create('fred@example.com')

            expect(service.findBySub('')).toBeNull()
            expect(service.findByEmail('')).toBeNull()
        })
    })

    // 관리자 화면이 생기기 전에는 계정을 시트에 직접 추가한다(docs/specs/0002_login.md)
    describe('시트에 대문자가 섞인 메일이 직접 입력된 계정', () => {
        beforeEach(() => {
            sheet.insert(ACCOUNT_COLUMNS.account_id, {
                계정_id: '', 직원_id: String(newEmployee()), 이메일: 'Fred@Example.com', sub: '', 상태: '활성', 권한_id: '4',
                등록시각: '', 수정시각: '', 삭제시각: '',
            })
        })

        it('메일로 찾을 수 있다', () => {
            expect(service.findByEmail('fred@example.com')?.account_id).toBe(1)
        })

        it('같은 메일의 계정을 또 만들 수 없다', () => {
            expect(() => create('fred@example.com')).toThrow(DomainError)
            expect(rows()).toHaveLength(1)
        })
    })

    describe('연결된 직원 확인', () => {
        it('없거나 삭제된 직원의 계정은 만들 수 없다', () => {
            const employee_id = newEmployee()
            employeeService.softDelete(employee_id)

            expect(() => service.create({ employee_id: 99, email: 'a@example.com', role_id: 4 })).toThrow('연결할 직원이 없습니다: 99')
            expect(() => service.create({ employee_id, email: 'a@example.com', role_id: 4 })).toThrow(`연결할 직원이 없습니다: ${employee_id}`)
            expect(rows()).toHaveLength(0)
        })

        it('직원 한 명에 계정은 하나만 만들 수 있고, 삭제하면 다시 만들 수 있다', () => {
            const { account_id, employee_id } = create('a@example.com')

            expect(() => service.create({ employee_id, email: 'b@example.com', role_id: 4 })).toThrow('이미 계정이 있는 직원입니다: 1')
            service.softDelete(account_id)
            expect(service.create({ employee_id, email: 'b@example.com', role_id: 4 }).account_id).toBe(2)
            expect(() => service.restore(account_id)).toThrow('이미 계정이 있는 직원입니다: 1')
        })

        it('직원을 삭제해도 계정은 그대로이고, 그 직원이 삭제된 동안에는 삭제한 계정을 복구할 수 없다', () => {
            const account = create('a@example.com')
            employeeService.softDelete(account.employee_id)
            expect(service.findById(account.account_id)).toEqual(account)

            service.softDelete(account.account_id)
            expect(() => service.restore(account.account_id)).toThrow('연결할 직원이 없습니다: 1')

            employeeService.restore(account.employee_id)
            expect(service.restore(account.account_id).deleted_at).toBe('')
        })
    })

    it('시트를 읽고 쓰는 일은 모두 잠금 안에서 한다', () => {
        const calls = watchLock(sheet, lock)

        const { account_id } = create('fred@example.com')
        service.saveSub(account_id, 'google-sub-1')
        service.softDelete(account_id)
        service.restore(account_id)

        expect(calls).not.toHaveLength(0)
        expect(calls.filter((call) => !call.locked)).toEqual([])
    })

    describe('saveSub', () => {
        it('빈 sub에 값을 저장하면 sub와 updated_at이 기록된다', () => {
            const account = create('fred@example.com')
            const updated = service.saveSub(account.account_id, 'google-sub-1')

            expect(updated.sub).toBe('google-sub-1')
            expect(updated.updated_at).toBe('2026-12-22T10:01:00+09:00')
            expect(updated.created_at).toBe(account.created_at)
            expect(rows()[0]).toEqual(updated)
        })

        it('이미 sub가 있으면 에러가 난다', () => {
            const account = create('fred@example.com')
            service.saveSub(account.account_id, 'google-sub-1')

            expect(() => service.saveSub(account.account_id, 'google-sub-2')).toThrow(DomainError)
            expect(rows()[0].sub).toBe('google-sub-1')
        })

        it('빈 sub는 저장할 수 없다', () => {
            const account = create('fred@example.com')

            expect(() => service.saveSub(account.account_id, '  ')).toThrow('sub는 필수입니다')
            expect(rows()[0]).toEqual(account)
        })

        it('삭제하고 복구해도 sub는 그대로다', () => {
            const account = create('fred@example.com')
            service.saveSub(account.account_id, 'google-sub-1')

            expect(service.softDelete(account.account_id).sub).toBe('google-sub-1')
            expect(service.restore(account.account_id).sub).toBe('google-sub-1')
        })

        it('다른 계정이 쓰는 sub면 에러가 난다', () => {
            const a = create('a@example.com')
            const b = create('b@example.com')
            service.saveSub(a.account_id, 'google-sub-1')

            expect(() => service.saveSub(b.account_id, 'google-sub-1')).toThrow(DomainError)
            expect(rows()[1]).toEqual(b)
        })

        it('삭제된 계정에는 저장할 수 없다', () => {
            const account = create('fred@example.com')
            service.softDelete(account.account_id)

            expect(() => service.saveSub(account.account_id, 'google-sub-1')).toThrow(DomainError)
        })
    })

    describe('softDelete, restore', () => {
        it('소프트 삭제하면 행은 남고 deleted_at이 기록된다', () => {
            const account = create('fred@example.com')
            const deleted = service.softDelete(account.account_id)

            expect(rows()).toHaveLength(1)
            expect(deleted.deleted_at).toBe('2026-12-22T10:01:00+09:00')
            expect(deleted.updated_at).toBe(account.updated_at)
        })

        it('복구하면 deleted_at이 비고 updated_at이 갱신된다', () => {
            const account = create('fred@example.com')
            service.softDelete(account.account_id)
            const result = service.restore(account.account_id)

            expect(result.deleted_at).toBe('')
            expect(result.updated_at).toBe('2026-12-22T10:02:00+09:00')
            expect(rows()[0]).toEqual(result)
        })

        it('이미 삭제된 계정을 삭제하거나, 삭제되지 않은 계정을 복구하면 에러가 난다', () => {
            const account = create('fred@example.com')

            expect(() => service.restore(account.account_id)).toThrow(DomainError)
            service.softDelete(account.account_id)
            expect(() => service.softDelete(account.account_id)).toThrow(DomainError)
        })

        it('같은 메일의 다른 계정이 살아 있으면 복구할 수 없다', () => {
            const old = create('fred@example.com')
            service.softDelete(old.account_id)
            create('fred@example.com')

            expect(() => service.restore(old.account_id)).toThrow(DomainError)
        })

        it('삭제된 계정의 sub를 다른 계정이 쓰고 있으면 복구할 수 없고 시트가 바뀌지 않는다', () => {
            const old = create('a@example.com')
            service.saveSub(old.account_id, 'google-sub-1')
            service.softDelete(old.account_id)
            const other = create('b@example.com')
            service.saveSub(other.account_id, 'google-sub-1')
            const before = rows()

            expect(() => service.restore(old.account_id)).toThrow('이미 다른 계정에 연결된 sub입니다')
            expect(rows()).toEqual(before)
        })

        it('없는 번호면 에러가 난다', () => {
            expect(() => service.softDelete(99)).toThrow('계정이 없습니다: 99')
        })
    })
})
