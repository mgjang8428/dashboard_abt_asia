import { beforeEach, describe, expect, it } from 'vitest'
import type { Account } from '../../../../src/domain/account/entity/account.ts'
import { DomainError } from '../../../../src/common/errors.ts'
import type { AccountService } from '../../../../src/domain/account/service/accountService.ts'
import type { SheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import { createTestContainer, watchLock, type fakeLock } from '../../../support/fakes.ts'

describe('accountService', () => {
    /** 삭제된 행을 포함한 시트의 모든 행. */
    let rows: () => Account[]
    let lock: ReturnType<typeof fakeLock>
    let service: AccountService
    let sheet: SheetClient

    beforeEach(() => {
        const container = createTestContainer()
        const { accountSheet, accountMapper } = container.cradle
        sheet = accountSheet
        rows = () => accountSheet.read().rows.map((row) => accountMapper.toEntity(row.record))
        lock = container.cradle.lock as ReturnType<typeof fakeLock>
        service = container.cradle.accountService
    })

    describe('create', () => {
        it('다음 번호, 소문자 메일, 빈 sub, created_at·updated_at을 기록한다', () => {
            const account = service.create('  Fred@example.com ')

            expect(account).toEqual({
                account_num: 1,
                email: 'fred@example.com',
                sub: '',
                created_at: '2026-12-22T10:00:00+09:00',
                updated_at: '2026-12-22T10:00:00+09:00',
                deleted_at: '',
            })
            expect(rows()).toEqual([account])
            expect(lock.count).toBe(1)
        })

        it('번호는 삭제된 행을 포함한 최대값 + 1이다', () => {
            service.create('a@example.com')
            const second = service.create('b@example.com')
            service.softDelete(second.account_num!)

            expect(service.create('c@example.com').account_num).toBe(3)
        })

        it('이미 있는 메일(대소문자 무시)이면 에러가 나고 행이 추가되지 않는다', () => {
            service.create('fred@example.com')

            expect(() => service.create('FRED@example.com')).toThrow(DomainError)
            expect(rows()).toHaveLength(1)
        })

        it('삭제된 계정의 메일로는 새 계정을 만들 수 있다', () => {
            const old = service.create('fred@example.com')
            service.softDelete(old.account_num!)

            expect(service.create('fred@example.com').account_num).toBe(2)
        })

        it('빈 메일이면 에러가 난다', () => {
            expect(() => service.create('  ')).toThrow('email은 필수입니다')
            expect(rows()).toHaveLength(0)
        })
    })

    describe('조회', () => {
        it('메일(대소문자 무시), sub, 번호로 찾고, 삭제된 계정은 나오지 않는다', () => {
            const account = service.create('fred@example.com')
            const withSub = service.saveSub(account.account_num!, 'google-sub-1')

            expect(service.findByEmail('Fred@example.com')).toEqual(withSub)
            expect(service.findBySub('google-sub-1')).toEqual(withSub)
            expect(service.findByNum(account.account_num!)).toEqual(withSub)

            service.softDelete(account.account_num!)

            expect(service.findByEmail('fred@example.com')).toBeNull()
            expect(service.findBySub('google-sub-1')).toBeNull()
            expect(service.findByNum(account.account_num!)).toBeNull()
        })

        it('빈 메일이나 빈 sub로는 찾지 않는다', () => {
            service.create('fred@example.com')

            expect(service.findBySub('')).toBeNull()
            expect(service.findByEmail('')).toBeNull()
        })
    })

    // 관리자 화면이 생기기 전에는 계정을 시트에 직접 추가한다(docs/specs/login.md)
    describe('시트에 대문자가 섞인 메일이 직접 입력된 계정', () => {
        beforeEach(() => {
            sheet.insert('account_num', {
                account_num: '', email: 'Fred@Example.com', sub: '', created_at: '', updated_at: '', deleted_at: '',
            })
        })

        it('메일로 찾을 수 있다', () => {
            expect(service.findByEmail('fred@example.com')?.account_num).toBe(1)
        })

        it('같은 메일의 계정을 또 만들 수 없다', () => {
            expect(() => service.create('fred@example.com')).toThrow(DomainError)
            expect(rows()).toHaveLength(1)
        })
    })

    it('시트를 읽고 쓰는 일은 모두 잠금 안에서 한다', () => {
        const calls = watchLock(sheet, lock)

        const { account_num } = service.create('fred@example.com')
        service.saveSub(account_num!, 'google-sub-1')
        service.softDelete(account_num!)
        service.restore(account_num!)

        expect(calls).not.toHaveLength(0)
        expect(calls.filter((call) => !call.locked)).toEqual([])
    })

    describe('saveSub', () => {
        it('빈 sub에 값을 저장하면 sub와 updated_at이 기록된다', () => {
            const account = service.create('fred@example.com')
            const updated = service.saveSub(account.account_num!, 'google-sub-1')

            expect(updated.sub).toBe('google-sub-1')
            expect(updated.updated_at).toBe('2026-12-22T10:01:00+09:00')
            expect(updated.created_at).toBe(account.created_at)
            expect(rows()[0]).toEqual(updated)
        })

        it('이미 sub가 있으면 에러가 난다', () => {
            const account = service.create('fred@example.com')
            service.saveSub(account.account_num!, 'google-sub-1')

            expect(() => service.saveSub(account.account_num!, 'google-sub-2')).toThrow(DomainError)
            expect(rows()[0].sub).toBe('google-sub-1')
        })

        it('빈 sub는 저장할 수 없다', () => {
            const account = service.create('fred@example.com')

            expect(() => service.saveSub(account.account_num!, '  ')).toThrow('sub는 필수입니다')
            expect(rows()[0]).toEqual(account)
        })

        it('삭제하고 복구해도 sub는 그대로다', () => {
            const account = service.create('fred@example.com')
            service.saveSub(account.account_num!, 'google-sub-1')

            expect(service.softDelete(account.account_num!).sub).toBe('google-sub-1')
            expect(service.restore(account.account_num!).sub).toBe('google-sub-1')
        })

        it('다른 계정이 쓰는 sub면 에러가 난다', () => {
            const a = service.create('a@example.com')
            const b = service.create('b@example.com')
            service.saveSub(a.account_num!, 'google-sub-1')

            expect(() => service.saveSub(b.account_num!, 'google-sub-1')).toThrow(DomainError)
            expect(rows()[1]).toEqual(b)
        })

        it('삭제된 계정에는 저장할 수 없다', () => {
            const account = service.create('fred@example.com')
            service.softDelete(account.account_num!)

            expect(() => service.saveSub(account.account_num!, 'google-sub-1')).toThrow(DomainError)
        })
    })

    describe('softDelete, restore', () => {
        it('소프트 삭제하면 행은 남고 deleted_at이 기록된다', () => {
            const account = service.create('fred@example.com')
            const deleted = service.softDelete(account.account_num!)

            expect(rows()).toHaveLength(1)
            expect(deleted.deleted_at).toBe('2026-12-22T10:01:00+09:00')
            expect(deleted.updated_at).toBe(account.updated_at)
        })

        it('복구하면 deleted_at이 비고 updated_at이 갱신된다', () => {
            const account = service.create('fred@example.com')
            service.softDelete(account.account_num!)
            const result = service.restore(account.account_num!)

            expect(result.deleted_at).toBe('')
            expect(result.updated_at).toBe('2026-12-22T10:02:00+09:00')
            expect(rows()[0]).toEqual(result)
        })

        it('이미 삭제된 계정을 삭제하거나, 삭제되지 않은 계정을 복구하면 에러가 난다', () => {
            const account = service.create('fred@example.com')

            expect(() => service.restore(account.account_num!)).toThrow(DomainError)
            service.softDelete(account.account_num!)
            expect(() => service.softDelete(account.account_num!)).toThrow(DomainError)
        })

        it('같은 메일의 다른 계정이 살아 있으면 복구할 수 없다', () => {
            const old = service.create('fred@example.com')
            service.softDelete(old.account_num!)
            service.create('fred@example.com')

            expect(() => service.restore(old.account_num!)).toThrow(DomainError)
        })

        it('삭제된 계정의 sub를 다른 계정이 쓰고 있으면 복구할 수 없고 시트가 바뀌지 않는다', () => {
            const old = service.create('a@example.com')
            service.saveSub(old.account_num!, 'google-sub-1')
            service.softDelete(old.account_num!)
            const other = service.create('b@example.com')
            service.saveSub(other.account_num!, 'google-sub-1')
            const before = rows()

            expect(() => service.restore(old.account_num!)).toThrow('이미 다른 계정에 연결된 sub입니다')
            expect(rows()).toEqual(before)
        })

        it('없는 번호면 에러가 난다', () => {
            expect(() => service.softDelete(99)).toThrow('계정이 없습니다: 99')
        })
    })
})
