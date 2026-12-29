import { beforeEach, describe, expect, it } from 'vitest'
import { DomainError } from '../../../../src/common/errors.ts'
import type { CreateEmployeeCommand, UpdateEmployeeCommand } from '../../../../src/domain/employee/dto/employeeDto.ts'
import { toEmployeeResult, type EmployeeResult } from '../../../../src/domain/employee/dto/employeeDto.ts'
import type { EmployeeService } from '../../../../src/domain/employee/service/employeeService.ts'
import type { SheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import type { Lock } from '../../../../src/common/lock/scriptLock.ts'
import { createTestContainer, watchLock } from '../../../support/fakes.ts'

function profile(overrides: UpdateEmployeeCommand = {}): CreateEmployeeCommand {
    return {
        employee_no: '',
        name: '홍길동',
        corporation: '',
        team: '',
        part: '',
        joined_on: '',
        english_nickname: '',
        position: '',
        job: '',
        category: '',
        ...overrides,
    }
}

describe('employeeService', () => {
    /** 삭제된 행을 포함한 시트의 모든 행. */
    let rows: () => EmployeeResult[]
    let service: EmployeeService
    let sheet: SheetClient
    let lock: Lock

    beforeEach(() => {
        const container = createTestContainer()
        const { employeeSheet, employeeMapper } = container.cradle
        sheet = employeeSheet
        lock = container.cradle.lock
        rows = () => employeeSheet.read().rows.map((row) => toEmployeeResult(employeeMapper.toEntity(row.record)))
        service = container.cradle.employeeService
    })

    describe('create', () => {
        it('다음 번호와 값, created_at·updated_at을 기록하고 앞뒤 공백을 지운다', () => {
            const employee = service.create(profile({ employee_no: ' 26510 ', name: ' 인성정 ', team: '국내사업팀' }))

            expect(employee).toMatchObject({
                employee_id: 1,
                employee_no: '26510',
                name: '인성정',
                team: '국내사업팀',
                created_at: '2026-12-22T10:00:00+09:00',
                deleted_at: '',
            })
            expect(rows()).toEqual([employee])
        })

        it('사번이 있는데 name이 없으면 에러가 난다', () => {
            expect(() => service.create(profile({ employee_no: '26510', name: '  ' }))).toThrow('성명은 필수입니다')
            expect(rows()).toHaveLength(0)
        })

        it('사번이 없으면 name 없이 만들 수 있다', () => {
            expect(service.create(profile({ name: '  ' }))).toMatchObject({ name: '', is_custom: true })
            expect(rows()).toHaveLength(1)
        })

        it('중복 employee_no면 에러가 나고, 빈 employee_no는 여러 명이어도 된다', () => {
            service.create(profile({ employee_no: '26510' }))
            service.create(profile({ name: '외부 1' }))
            service.create(profile({ name: '외부 2' }))

            expect(() => service.create(profile({ employee_no: '26510', name: '다른 사람' }))).toThrow(DomainError)
            expect(rows()).toHaveLength(3)
        })

        it('삭제된 직원의 employee_no는 다시 쓸 수 있다', () => {
            const old = service.create(profile({ employee_no: '26510' }))
            service.softDelete(old.employee_id)

            expect(service.create(profile({ employee_no: '26510' })).employee_id).toBe(2)
        })
    })

    describe('update', () => {
        it('값이 바뀌면 저장하고 updated_at을 갱신한다', () => {
            const employee = service.create(profile({ team: '국내사업팀' }))
            const updated = service.update(employee.employee_id, { team: '해외사업팀' })

            expect(updated.team).toBe('해외사업팀')
            expect(updated.updated_at).toBe('2026-12-22T10:01:00+09:00')
            expect(rows()[0]).toEqual(updated)
        })

        it('같은 값으로 수정하면 updated_at이 바뀌지 않는다', () => {
            const employee = service.create(profile({ team: '국내사업팀' }))
            const result = service.update(employee.employee_id, { team: ' 국내사업팀 ', name: '홍길동' })

            expect(result).toEqual(employee)
            expect(rows()[0]).toEqual(employee)
        })

        it('사번이 그대로면 자기 자신과는 중복으로 보지 않는다', () => {
            const employee = service.create(profile({ employee_no: '26510' }))

            expect(service.update(employee.employee_id, { team: '새 팀' }).team).toBe('새 팀')
        })

        it('수정 결과가 규칙을 어기면 에러가 나고 저장하지 않는다', () => {
            service.create(profile({ employee_no: '26510' }))
            const other = service.create(profile({ employee_no: '26511', name: '다른 사람' }))

            expect(() => service.update(other.employee_id, { employee_no: '26510' })).toThrow(DomainError)
            expect(() => service.update(other.employee_id, { name: '' })).toThrow(DomainError)
            expect(rows()[1]).toEqual(other)
        })

        it('삭제된 직원은 수정할 수 없다', () => {
            const employee = service.create(profile())
            service.softDelete(employee.employee_id)

            expect(() => service.update(employee.employee_id, { team: '새 팀' })).toThrow(DomainError)
        })
    })

    it.each<UpdateEmployeeCommand>([
        { employee_no: '26510' },
        { name: '새 이름' },
        { corporation: '새 법인' },
        { team: '새 팀' },
        { part: '새 파트' },
        { joined_on: '2005-03-02' },
        { english_nickname: 'Fred' },
        { position: '팀장' },
        { job: '개발' },
        { category: '정규직' },
    ])('값 하나만 바꿔도 저장한다: %o', (changes) => {
        const employee = service.create(profile())

        service.update(employee.employee_id, changes)

        expect(rows()[0]).toMatchObject({ ...changes, updated_at: '2026-12-22T10:01:00+09:00' })
    })

    it('수정할 수 없는 값을 함께 넘겨도 번호, 생성 시각, 삭제 시각은 바뀌지 않는다', () => {
        const employee = service.create(profile())
        const changes = { team: '새 팀', employee_id: 99, created_at: '바뀐 값', deleted_at: '바뀐 값' }

        service.update(employee.employee_id, changes)

        expect(rows()[0]).toMatchObject({ employee_id: 1, created_at: employee.created_at, deleted_at: '', team: '새 팀' })
    })

    it('새로 가져오는 값도 앞뒤 공백을 지우고, 동기화 경고는 비운 채 만든다', () => {
        const command = { ...profile({ english_nickname: ' Fred ', position: ' 팀장 ', job: ' 개발 ', category: ' 정규직 ' }), sync_warning: '넘긴 값' }

        const employee = service.create(command)

        expect(employee).toMatchObject({ english_nickname: 'Fred', position: '팀장', job: '개발', category: '정규직', sync_warning: '' })
        expect(rows()).toEqual([employee])
    })

    it('수정, 삭제, 복구해도 동기화 경고는 그대로이고 수정 값으로 넘겨도 바뀌지 않는다', () => {
        const { employee_id } = service.create(profile())
        const [row] = sheet.read().rows
        sheet.update('직원_id', { ...row.record, 동기화_경고: '확인 필요' })
        const changes = { team: '새 팀', sync_warning: '바뀐 값' }

        service.update(employee_id, changes)
        service.softDelete(employee_id)
        service.restore(employee_id)

        expect(rows()[0]).toMatchObject({ team: '새 팀', sync_warning: '확인 필요' })
    })

    it('시트를 읽고 쓰는 일은 모두 잠금 안에서 한다', () => {
        const calls = watchLock(sheet, lock)

        const { employee_id } = service.create(profile())
        service.update(employee_id, { team: '새 팀' })
        service.softDelete(employee_id)
        service.restore(employee_id)

        expect(calls).not.toHaveLength(0)
        expect(calls.filter((call) => !call.locked)).toEqual([])
    })

    describe('조회, softDelete, restore', () => {
        it('번호로 찾고, 삭제된 직원은 나오지 않는다', () => {
            const employee = service.create(profile())

            expect(service.findById(employee.employee_id)).toEqual(employee)

            service.softDelete(employee.employee_id)

            expect(service.findById(employee.employee_id)).toBeNull()
            expect(rows()).toHaveLength(1)
        })

        it('복구하면 deleted_at이 비고 updated_at이 갱신된다', () => {
            const employee = service.create(profile())
            service.softDelete(employee.employee_id)
            const result = service.restore(employee.employee_id)

            expect(result.deleted_at).toBe('')
            expect(result.updated_at).toBe('2026-12-22T10:02:00+09:00')
        })

        it('이미 삭제된 직원을 삭제하거나, 삭제되지 않은 직원을 복구하면 에러가 나고 시트가 바뀌지 않는다', () => {
            const employee = service.create(profile())

            expect(() => service.restore(employee.employee_id)).toThrow('삭제되지 않은 직원입니다: 1')
            expect(rows()).toEqual([employee])

            service.softDelete(employee.employee_id)
            const deleted = rows()

            expect(() => service.softDelete(employee.employee_id)).toThrow('삭제된 직원입니다: 1')
            expect(rows()).toEqual(deleted)
        })

        it('같은 employee_no의 다른 직원이 살아 있으면 복구할 수 없다', () => {
            const old = service.create(profile({ employee_no: '26510' }))
            service.softDelete(old.employee_id)
            service.create(profile({ employee_no: '26510' }))

            expect(() => service.restore(old.employee_id)).toThrow(DomainError)
        })
    })
})
