import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DomainError } from '../../../../src/common/errors.ts'
import type { AccountService } from '../../../../src/domain/account/service/accountService.ts'
import type { SheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import { ACCOUNT_COLUMNS } from '../../../../src/domain/account/repository/mapper/accountMapper.ts'
import { toAccountResult, type AccountResult } from '../../../../src/domain/account/dto/accountDto.ts'
import type { EmployeeService } from '../../../../src/domain/employee/service/employeeService.ts'
import type { Cradle } from '../../../../src/config/container.ts'
import { createAccount, createTestContainer, insertEmployee, takeLogs, watchLock, type fakeLock } from '../../../support/fakes.ts'

describe('accountService', () => {
    /** 삭제된 행을 포함한 시트의 모든 행. */
    let rows: () => AccountResult[]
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
        rows = () => accountSheet.read().rows.map((row) => toAccountResult(accountMapper.toEntity(row.record)))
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
                role_id: 3,
                is_admin: false,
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
            expect(() => create('  ')).toThrow('메일은 필수입니다')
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
                계정_id: '', 직원_id: String(newEmployee()), 이메일: 'Fred@Example.com', sub: '', 상태: '활성', 권한_id: '3',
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

            expect(() => service.create({ employee_id: 99, email: 'a@example.com', role_id: 3 })).toThrow('연결할 직원이 없습니다: 99')
            expect(() => service.create({ employee_id, email: 'a@example.com', role_id: 3 })).toThrow(`연결할 직원이 없습니다: ${employee_id}`)
            expect(rows()).toHaveLength(0)
        })

        it('직원 한 명에 계정은 하나만 만들 수 있고, 삭제하면 다시 만들 수 있다', () => {
            const { account_id, employee_id } = create('a@example.com')

            expect(() => service.create({ employee_id, email: 'b@example.com', role_id: 3 })).toThrow('이미 계정이 있는 직원입니다: 1')
            service.softDelete(account_id)
            expect(service.create({ employee_id, email: 'b@example.com', role_id: 3 }).account_id).toBe(2)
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

    describe('임의 사용자의 직원 값', () => {
        const added = ['영어닉네임', '직책', '직무', '구분', '동기화_경고']
        const profile = { name: '새사람', email: 'new@example.com', corporation: '', team: '', part: '' }

        it('등록하면 새 열은 빈 값이고, 수정해도 시트에 있던 값은 그대로다', () => {
            const cradle = createTestContainer().cradle
            const { accountService, employeeSheet } = cradle
            const admin = createAccount(cradle, 'admin@example.com', 1).account_id
            const user = accountService.createCustomUser({ ...profile, role_id: 3, requester_id: admin })
            const record = () => employeeSheet.read().rows
                .find((row) => row.record.직원_id === String(user.employee.employee_id))!.record

            expect(added.map((column) => record()[column])).toEqual(['', '', '', '', ''])

            const values = Object.fromEntries(added.map((column) => [column, `${column} 값`]))
            employeeSheet.update('직원_id', { ...record(), ...values })
            accountService.updateCustomUser({ ...profile, name: '다른이름', account_id: user.account.account_id, requester_id: admin })

            expect(record()).toMatchObject({ ...values, 성명: '다른이름' })
        })

        it('성명이 빈 사람은 성명을 비운 채로 등록하거나 수정할 수 없고 두 탭이 그대로다', () => {
            const cradle = createTestContainer().cradle
            const { accountService, employeeService, employeeSheet, accountSheet } = cradle
            const admin = createAccount(cradle, 'admin@example.com', 1).account_id
            const { employee_id } = employeeService.create({
                employee_no: '', name: '', corporation: '', team: '', part: '', joined_on: '', english_nickname: '',
                position: '', job: '', category: '',
            })
            const { account_id } = accountService.create({ employee_id, email: 'guest@example.com', role_id: 3 })
            const sheets = () => [employeeSheet.read().rows, accountSheet.read().rows]
            const before = sheets()

            expect(() => accountService.createCustomUser({ ...profile, name: ' ', role_id: 3, requester_id: admin }))
                .toThrow('성명은 필수입니다')
            expect(() => accountService.updateCustomUser({
                ...profile, name: '', email: 'changed@example.com', team: '새팀', account_id, requester_id: admin,
            })).toThrow('성명은 필수입니다')
            expect(sheets()).toEqual(before)
        })
    })

    describe('로그', () => {
        let cradle: Cradle
        let users: AccountService
        let adminId: number
        let userId: number
        const profile = { name: '새사람', email: 'new@example.com', corporation: '새법인', team: '새팀', part: '새파트' }

        beforeEach(() => {
            for (const method of ['info', 'warn'] as const) {
                vi.spyOn(console, method).mockImplementation(() => {})
            }
            cradle = createTestContainer().cradle
            users = cradle.accountService
            adminId = createAccount(cradle, 'admin@example.com', 1).account_id
            userId = users.createCustomUser({ ...profile, role_id: 3, requester_id: adminId }).account.account_id
        })

        const update = (change: Partial<typeof profile>) =>
            users.updateCustomUser({ ...profile, ...change, account_id: userId, requester_id: adminId })

        it('등록은 계정 번호만 적는다', () => {
            expect(takeLogs(cradle)).toEqual([['INFO', `사용자 등록: 계정 ${userId}번`]])
        })

        it.each([
            [{ name: '다른이름', team: '다른팀' }, '성명, 팀'],
            [{ email: 'other@example.com' }, '메일'],
            [{ corporation: '다른법인', part: '' }, '법인명, 파트'],
        ])('수정은 바뀐 항목의 이름만 적는다 (%j)', (change, names) => {
            cradle.logger.take()

            update(change)

            expect(takeLogs(cradle)).toEqual([['INFO', `사용자 수정: 계정 ${userId}번, ${names}`]])
        })

        it('상태와 권한은 이전 값과 새 값을 적고, 삭제는 계정 번호만 적는다', () => {
            cradle.logger.take()

            users.changeStatus({ account_id: userId, status: 'BLOCKED', requester_id: adminId })
            users.changeStatus({ account_id: userId, status: 'ACTIVE', requester_id: adminId })
            users.changeRole({ account_id: userId, role_id: 2, requester_id: adminId })
            users.softDeleteCustomUser({ account_id: userId, requester_id: adminId })

            expect(takeLogs(cradle)).toEqual([
                ['INFO', `상태 변경: 계정 ${userId}번, 활성 → 차단`],
                ['INFO', `상태 변경: 계정 ${userId}번, 차단 → 활성`],
                ['INFO', `권한 변경: 계정 ${userId}번, 일반 → C레벨`],
                ['INFO', `사용자 삭제: 계정 ${userId}번`],
            ])
        })

        it('값이 바뀌지 않으면 남기지 않는다', () => {
            cradle.logger.take()

            update({ name: ' 새사람 ', email: 'NEW@example.com' })
            users.changeStatus({ account_id: userId, status: 'ACTIVE', requester_id: adminId })
            users.changeRole({ account_id: userId, role_id: 3, requester_id: adminId })

            expect(takeLogs(cradle)).toEqual([])
        })

        it('저장에 실패하면 남기지 않는다', () => {
            vi.spyOn(cradle.accountSheet, 'update').mockImplementation(() => { throw new Error('저장 실패') })
            vi.spyOn(cradle.accountSheet, 'insert').mockImplementation(() => { throw new Error('저장 실패') })
            cradle.logger.take()

            expect(() => users.createCustomUser({ ...profile, email: 'x@example.com', role_id: 3, requester_id: adminId })).toThrow('저장 실패')
            // 직원 탭은 저장되고 계정 탭 저장만 실패한다
            expect(() => update({ name: '다른이름', email: 'other@example.com' })).toThrow('저장 실패')
            expect(() => users.changeStatus({ account_id: userId, status: 'BLOCKED', requester_id: adminId })).toThrow('저장 실패')
            expect(() => users.changeRole({ account_id: userId, role_id: 2, requester_id: adminId })).toThrow('저장 실패')
            expect(() => users.softDeleteCustomUser({ account_id: userId, requester_id: adminId })).toThrow('저장 실패')
            expect(takeLogs(cradle)).toEqual([])
        })

        it('잠금 안에서 관리자가 아니게 된 요청은 WARN 하나를 남긴다', () => {
            cradle.logger.take()

            expect(() => users.changeStatus({ account_id: adminId, status: 'BLOCKED', requester_id: userId })).toThrow('관리자만')
            expect(takeLogs(cradle)).toEqual([['WARN', '관리자 API 접근 거부']])
        })
    })
})
