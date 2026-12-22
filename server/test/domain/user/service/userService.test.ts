import { beforeEach, describe, expect, it } from 'vitest'
import { Account } from '../../../../src/domain/account/entity/account.ts'
import type { AccountService } from '../../../../src/domain/account/service/accountService.ts'
import { DomainError } from '../../../../src/common/errors.ts'
import type { User, UserProfile } from '../../../../src/domain/user/entity/user.ts'
import type { UserService } from '../../../../src/domain/user/service/userService.ts'
import { createTestContainer } from '../../../support/fakes.ts'

function profile(overrides: Partial<UserProfile> = {}): UserProfile {
    return {
        account_num: null,
        employee_no: '',
        name: '홍길동',
        english_name: '',
        corporation: '',
        work_location: '',
        team: '',
        part: '',
        position: '',
        job: '',
        employment_type: '',
        group_joined_on: '',
        ...overrides,
    }
}

describe('userService', () => {
    /** 삭제된 행을 포함한 시트의 모든 행. */
    let rows: () => User[]
    let service: UserService
    let accountService: AccountService

    beforeEach(() => {
        const container = createTestContainer()
        const { userSheet, userMapper, accountSheet, accountMapper } = container.cradle
        // 연결할 계정 1~5번. 시계가 흐르지 않도록 시트에 바로 넣는다
        for (let num = 1; num <= 5; num += 1) {
            accountSheet.insert('account_num', accountMapper.toRecord(Account.create(`${num}@example.com`, '')))
        }
        accountService = container.cradle.accountService
        rows = () => userSheet.read().rows.map((row) => userMapper.toEntity(row.record))
        service = container.cradle.userService
    })

    describe('create', () => {
        it('다음 번호와 값, created_at·updated_at을 기록하고 앞뒤 공백을 지운다', () => {
            const user = service.create(profile({ account_num: 3, employee_no: ' 26510 ', name: ' 인성정 ', team: '국내사업팀' }))

            expect(user).toMatchObject({
                user_num: 1,
                account_num: 3,
                employee_no: '26510',
                name: '인성정',
                team: '국내사업팀',
                created_at: '2026-12-22T10:00:00+09:00',
                deleted_at: '',
            })
            expect(rows()).toEqual([user])
        })

        it('name이 없으면 에러가 난다', () => {
            expect(() => service.create(profile({ name: '  ' }))).toThrow('name은 필수입니다')
            expect(rows()).toHaveLength(0)
        })

        it('이미 다른 사용자에 연결된 account_num이면 에러가 난다', () => {
            service.create(profile({ account_num: 1 }))

            expect(() => service.create(profile({ account_num: 1, name: '다른 사람' }))).toThrow(DomainError)
            expect(rows()).toHaveLength(1)
        })

        it('중복 employee_no면 에러가 나고, 빈 employee_no는 여러 명이어도 된다', () => {
            service.create(profile({ employee_no: '26510' }))
            service.create(profile({ name: '외부 1' }))
            service.create(profile({ name: '외부 2' }))

            expect(() => service.create(profile({ employee_no: '26510', name: '다른 사람' }))).toThrow(DomainError)
            expect(rows()).toHaveLength(3)
        })

        it('삭제된 사용자의 account_num, employee_no는 다시 쓸 수 있다', () => {
            const old = service.create(profile({ account_num: 1, employee_no: '26510' }))
            service.softDelete(old.user_num!)

            expect(service.create(profile({ account_num: 1, employee_no: '26510' })).user_num).toBe(2)
        })
    })

    describe('update', () => {
        it('값이 바뀌면 저장하고 updated_at을 갱신한다', () => {
            const user = service.create(profile({ team: '국내사업팀' }))
            const updated = service.update(user.user_num!, { team: '해외사업팀' })

            expect(updated.team).toBe('해외사업팀')
            expect(updated.updated_at).toBe('2026-12-22T10:01:00+09:00')
            expect(rows()[0]).toEqual(updated)
        })

        it('같은 값으로 수정하면 updated_at이 바뀌지 않는다', () => {
            const user = service.create(profile({ team: '국내사업팀' }))
            const result = service.update(user.user_num!, { team: ' 국내사업팀 ', name: '홍길동' })

            expect(result).toEqual(user)
            expect(rows()[0]).toEqual(user)
        })

        it('계정 번호와 사번이 그대로면 자기 자신과는 중복으로 보지 않는다', () => {
            const user = service.create(profile({ account_num: 1, employee_no: '26510' }))

            expect(service.update(user.user_num!, { team: '새 팀' }).team).toBe('새 팀')
        })

        it('수정 결과가 규칙을 어기면 에러가 나고 저장하지 않는다', () => {
            service.create(profile({ employee_no: '26510' }))
            const other = service.create(profile({ employee_no: '26511', name: '다른 사람' }))

            expect(() => service.update(other.user_num!, { employee_no: '26510' })).toThrow(DomainError)
            expect(() => service.update(other.user_num!, { name: '' })).toThrow(DomainError)
            expect(rows()[1]).toEqual(other)
        })

        it('삭제된 사용자는 수정할 수 없다', () => {
            const user = service.create(profile())
            service.softDelete(user.user_num!)

            expect(() => service.update(user.user_num!, { team: '새 팀' })).toThrow(DomainError)
        })
    })

    describe('연결된 계정 확인', () => {
        it('없거나 삭제된 계정으로는 만들 수 없고, 계정 없이는 만들 수 있다', () => {
            accountService.softDelete(2)

            expect(() => service.create(profile({ account_num: 99 }))).toThrow('연결할 계정이 없습니다: 99')
            expect(() => service.create(profile({ account_num: 2 }))).toThrow('연결할 계정이 없습니다: 2')
            expect(rows()).toHaveLength(0)
            expect(service.create(profile()).account_num).toBeNull()
        })

        it('없는 계정으로 바꿀 수 없고, 있는 계정으로는 바꾸거나 연결을 끊을 수 있다', () => {
            const user = service.create(profile({ account_num: 1 }))

            expect(() => service.update(user.user_num!, { account_num: 99 })).toThrow(DomainError)
            expect(rows()[0]).toEqual(user)
            expect(service.update(user.user_num!, { account_num: 2 }).account_num).toBe(2)
            expect(service.update(user.user_num!, { account_num: null }).account_num).toBeNull()
        })

        it('계정을 삭제해도 사용자는 그대로이고, 다른 값은 수정할 수 있다', () => {
            const user = service.create(profile({ account_num: 1 }))
            accountService.softDelete(1)

            expect(service.findByNum(user.user_num!)).toEqual(user)
            expect(service.update(user.user_num!, { team: '새 팀' })).toMatchObject({ account_num: 1, team: '새 팀' })
        })

        it('그 사이 계정이 삭제됐으면 사용자를 복구할 수 없다', () => {
            const user = service.create(profile({ account_num: 1 }))
            service.softDelete(user.user_num!)
            accountService.softDelete(1)

            expect(() => service.restore(user.user_num!)).toThrow('연결할 계정이 없습니다: 1')
            expect(rows()[0].deleted_at).not.toBe('')

            accountService.restore(1)
            expect(service.restore(user.user_num!).deleted_at).toBe('')
        })
    })

    describe('조회, softDelete, restore', () => {
        it('번호와 계정 번호로 찾고, 삭제된 사용자는 나오지 않는다', () => {
            const user = service.create(profile({ account_num: 5 }))

            expect(service.findByNum(user.user_num!)).toEqual(user)
            expect(service.findByAccountNum(5)).toEqual(user)

            service.softDelete(user.user_num!)

            expect(service.findByNum(user.user_num!)).toBeNull()
            expect(service.findByAccountNum(5)).toBeNull()
            expect(rows()).toHaveLength(1)
        })

        it('복구하면 deleted_at이 비고 updated_at이 갱신된다', () => {
            const user = service.create(profile())
            service.softDelete(user.user_num!)
            const result = service.restore(user.user_num!)

            expect(result.deleted_at).toBe('')
            expect(result.updated_at).toBe('2026-12-22T10:02:00+09:00')
        })

        it('같은 employee_no의 다른 사용자가 살아 있으면 복구할 수 없다', () => {
            const old = service.create(profile({ employee_no: '26510' }))
            service.softDelete(old.user_num!)
            service.create(profile({ employee_no: '26510' }))

            expect(() => service.restore(old.user_num!)).toThrow(DomainError)
        })
    })
})
