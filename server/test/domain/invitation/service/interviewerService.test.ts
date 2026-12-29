import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateInvitationCommand } from '../../../../src/domain/invitation/dto/invitationDto.ts'
import { createAccount, createTestContainer, insertPosting, takeLogs, writeStatus } from '../../../support/fakes.ts'

const EMAIL = 'new@example.com'

describe('interviewerService의 부분 실패', () => {
    let cradle: ReturnType<typeof createTestContainer>['cradle']
    let adminId: number

    beforeEach(() => {
        for (const method of ['info', 'warn', 'error'] as const) {
            vi.spyOn(console, method).mockImplementation(() => {})
        }
        cradle = createTestContainer().cradle
        insertPosting(cradle, { posting_id: 'P-1', title: '공고', status: '진행' })
        adminId = createAccount(cradle, 'admin@example.com', 1).account_id
    })

    afterEach(() => vi.restoreAllMocks())

    const invite = (values: Partial<CreateInvitationCommand> = {}) =>
        cradle.interviewerService.create({ posting_id: 'P-1', email: EMAIL, requester_id: adminId, ...values })

    const rows = (sheet: 'employeeSheet' | 'accountSheet' | 'invitationSheet') => cradle[sheet].read().rows.map((row) => row.record)
    /** 삭제되지 않은 행의 수. 직원, 계정, 초대 순서다. */
    const active = () => (['employeeSheet', 'accountSheet', 'invitationSheet'] as const)
        .map((sheet) => rows(sheet).filter((record) => record.삭제시각 === '').length)

    const fail = (): never => {
        throw new Error('쓰기 실패')
    }
    const errorLogs = () => takeLogs(cradle).filter(([level]) => level === 'ERROR').map(([, message]) => message)

    it.each([
        ['면접관_초대', 'invitationSheet', 0],
        ['직원_계정', 'accountSheet', 1],
    ] as const)('등록하다 %s에 쓰지 못하면 이번에 쓴 행에 삭제시각을 적고, 다시 하면 초대된다', (_name, sheet, invitations) => {
        const spy = vi.spyOn(cradle[sheet], 'insert').mockImplementationOnce(fail)

        expect(() => invite({ confirm: 'REGISTER' })).toThrow('쓰기 실패')

        spy.mockRestore()
        expect(active()).toEqual([1, 1, 0])
        expect(rows('employeeSheet')).toHaveLength(2)
        expect(rows('employeeSheet')[1].삭제시각).not.toBe('')
        expect(rows('invitationSheet')).toHaveLength(invitations)
        expect(errorLogs()).toEqual([])

        expect(invite({ confirm: 'REGISTER' })).toMatchObject({ result: 'INVITED' })
        expect(active()).toEqual([2, 2, 1])
    })

    it('등록하다 첫 저장인 직원에 쓰지 못하면 아무 탭에도 남지 않고, 다시 하면 초대된다', () => {
        const spy = vi.spyOn(cradle.employeeSheet, 'insert').mockImplementationOnce(fail)

        expect(() => invite({ confirm: 'REGISTER' })).toThrow('쓰기 실패')

        spy.mockRestore()
        expect([rows('employeeSheet').length, rows('accountSheet').length, rows('invitationSheet').length]).toEqual([1, 1, 0])
        expect(errorLogs()).toEqual([])
        expect(invite({ confirm: 'REGISTER' })).toMatchObject({ result: 'INVITED' })
        expect(active()).toEqual([2, 2, 1])
    })

    it('차단을 풀다 쓰지 못하면 새 초대에 삭제시각을 적고 계정은 차단 그대로다. 다시 하면 초대된다', () => {
        const { account_id } = createAccount(cradle, EMAIL)
        writeStatus(cradle, account_id, '차단')
        const before = rows('accountSheet')
        const spy = vi.spyOn(cradle.accountSheet, 'update').mockImplementationOnce(fail)

        expect(() => invite({ confirm: 'ACTIVATE', account_id })).toThrow('쓰기 실패')

        spy.mockRestore()
        expect(rows('accountSheet')).toEqual(before)
        expect(rows('invitationSheet').map((record) => record.삭제시각 !== '')).toEqual([true])

        expect(invite({ confirm: 'ACTIVATE', account_id })).toMatchObject({ result: 'INVITED' })
        expect(rows('accountSheet')[1].상태).toBe('활성')
    })

    it('되돌리지도 못하면 번호만 ERROR로 남기고 처음 에러를 던지며, 로그인할 계정은 없다', () => {
        vi.spyOn(cradle.accountSheet, 'insert').mockImplementationOnce(fail)
        vi.spyOn(cradle.invitationSheet, 'updateRow').mockImplementation(() => {
            throw new Error('되돌리기 실패')
        })
        vi.spyOn(cradle.employeeSheet, 'update').mockImplementation(() => {
            throw new Error('되돌리기 실패')
        })

        expect(() => invite({ confirm: 'REGISTER' })).toThrow('쓰기 실패')

        expect(errorLogs()).toEqual([
            '면접관 초대 1번: 저장에 실패했고 되돌리지 못했습니다. 시트에서 삭제시각을 적어 주세요',
            '직원 2번: 저장에 실패했고 되돌리지 못했습니다. 시트에서 삭제시각을 적어 주세요',
        ])
        expect(cradle.accountService.findByEmail(EMAIL)).toBeNull()
    })

    it('차단을 풀다 실패하고 되돌리지도 못하면 초대 번호만 남고 계정은 차단이다', () => {
        const { account_id } = createAccount(cradle, EMAIL)
        writeStatus(cradle, account_id, '차단')
        vi.spyOn(cradle.accountSheet, 'update').mockImplementationOnce(fail)
        vi.spyOn(cradle.invitationSheet, 'updateRow').mockImplementationOnce(() => {
            throw new Error('되돌리기 실패')
        })

        expect(() => invite({ confirm: 'ACTIVATE', account_id })).toThrow('쓰기 실패')

        expect(errorLogs()).toEqual(['면접관 초대 1번: 저장에 실패했고 되돌리지 못했습니다. 시트에서 삭제시각을 적어 주세요'])
        expect(cradle.accountService.findById(account_id)!.status).toBe('BLOCKED')
    })
})
