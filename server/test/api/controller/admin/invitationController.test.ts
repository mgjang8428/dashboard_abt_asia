import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CandidatesResponse, InterviewersResponse } from '../../../../src/api/dto/admin/invitationDto.ts'
import type { BoardResponse, PostingListResponse } from '../../../../src/api/dto/postingDto.ts'
import { runFilterChain } from '../../../../src/api/filter/filterChain.ts'
import type { Handler } from '../../../../src/api/types.ts'
import { container } from '../../../../src/config/container.ts'
import { filterConfig } from '../../../../src/config/filterConfig.ts'
import { serverApi } from '../../../../src/main.ts'
import {
    beforeNextLock,
    insertApplicant,
    insertEmployee,
    insertInvitation,
    insertPosting,
    registerFakes,
    takeLogs,
    writeStatus,
} from '../../../support/fakes.ts'

const FORBIDDEN = { status: 403, data: { code: 'FORBIDDEN', message: '관리자만 사용할 수 있습니다' } }

interface Person {
    account_id: number
    employee_id: number
    token: string
}

let admin: Person

beforeEach(() => {
    const { cradle } = registerFakes(container)
    insertPosting(cradle, { posting_id: 'P-1', title: '진행 공고', status: '진행' })
    insertPosting(cradle, { posting_id: 'P-2', title: '마감 공고', status: '마감' })
    insertPosting(cradle, { posting_id: 'P-9', title: '삭제 공고', deleted_at: '2026-12-20T00:00:00+09:00' })
    insertApplicant(cradle, {
        applicant_id: '1', name: '지원자', posting_id: 'P-1', stage: '서류접수',
        desired_salary: '비밀연봉', memo: '비밀메모', email: 'applicant@example.com',
    })
    admin = person(1, '관리자A')
})

/** 권한을 가진 사람을 만들고 로그인시킨다. */
function person(roleId: number, name: string): Person {
    const { accountService, accountSheet, sessionService } = container.cradle
    const employee_id = insertEmployee(container.cradle, name)
    const { account_id } = accountService.create({
        employee_id, email: `user${employee_id}@example.com`, role_id: roleId === 99 ? 3 : roleId,
    })
    const token = sessionService.create(account_id).accessToken
    // 권한 탭에 없는 번호는 계정을 만든 뒤 시트에서 바꾼다
    if (roleId === 99) {
        accountSheet.update('계정_id', { 계정_id: String(account_id), 권한_id: '99' })
    }
    return { account_id, employee_id, token }
}

const rows = () => container.cradle.invitationSheet.read().rows.map(({ record }) => record)

const invite = (participantId: unknown, postingId: unknown = 'P-1', token: string | undefined = admin.token) =>
    serverApi({ method: 'POST', url: '/admin/invitations', token, data: { posting_id: postingId, participant_id: participantId } })

const cancel = (invitationId: string, token: string | undefined = admin.token) =>
    serverApi({ method: 'DELETE', url: '/admin/invitations', token, params: { invitation_id: invitationId } })

const getCandidates = (postingId = 'P-1', token: string | undefined = admin.token) =>
    serverApi({ method: 'GET', url: '/admin/invitations/candidates', token, params: { posting_id: postingId } })

const getBoard = (token: string, postingId = 'P-1') =>
    serverApi({ method: 'GET', url: '/postings/board', token, params: { posting_id: postingId } })

function candidates(postingId = 'P-1'): CandidatesResponse {
    const response = getCandidates(postingId)
    expect(response.status).toBe(200)
    return response.data as CandidatesResponse
}

describe('초대받은 사람의 화면', () => {
    it('초대받은 일반의 보드에는 연봉, 메모, 메일 값이 없다', () => {
        const general = person(3, '일반A')
        invite(general.employee_id)

        const data = getBoard(general.token).data as BoardResponse

        expect(Object.keys(data)).toEqual(['posting', 'interviewers', 'applicants'])
        expect(data.interviewers).toEqual(['일반A'])
        const text = JSON.stringify(data)
        for (const secret of ['비밀', '@', 'desired_salary', 'memo', 'email', 'invitation']) {
            expect(text, secret).not.toContain(secret)
        }
    })

    it('초대받지 않은 일반은 403이고, 없앤 권한 4와 모르는 권한은 초대가 있어도 403이다', () => {
        const general = person(3, '일반A')
        const removedRole = person(4, '삭제권한A')
        const unknown = person(99, '모름A')
        insertInvitation(container.cradle, 'P-1', removedRole.employee_id)
        insertInvitation(container.cradle, 'P-1', unknown.employee_id)

        for (const { token } of [general, removedRole, unknown]) {
            expect(getBoard(token).status).toBe(403)
        }
    })

    it('일반의 목록에는 모든 공고가 있고 초대받은 공고에만 인원 수가 있다', () => {
        const general = person(3, '일반A')
        invite(general.employee_id, 'P-2')

        const { postings } = serverApi({ method: 'GET', url: '/postings', token: general.token }).data as PostingListResponse

        expect(postings.map((posting) => [posting.posting_id, posting.can_view_applicants, posting.stage_counts !== undefined]))
            .toEqual([['P-1', false, false], ['P-2', true, true]])
    })
})

describe('POST /admin/invitations', () => {
    it('한 행을 만들고 초대자는 로그인한 관리자다. 요청에 넣은 초대자는 무시한다', () => {
        const general = person(3, '일반A')

        const response = serverApi({
            method: 'POST', url: '/admin/invitations', token: admin.token,
            data: { posting_id: 'P-1', participant_id: general.employee_id, inviter_id: 999 },
        })

        expect(response).toEqual({
            status: 200,
            data: { interviewers: ['일반A'], invitations: [{ invitation_id: 1, name: '일반A', team: '', part: '' }] },
        })
        expect(rows()).toEqual([{
            초대_id: '1', 공고_id: 'P-1', 참여자_id: String(general.employee_id), 초대자_id: String(admin.employee_id),
            등록시각: expect.stringContaining('2026-12-22'), 수정시각: expect.stringContaining('2026-12-22'), 삭제시각: '',
        }])
    })

    it('같은 사람을 두 번 초대해도 한 행이고, 취소한 뒤에는 새 행을 만들고 옛 행은 그대로다', () => {
        const general = person(3, '일반A')
        invite(general.employee_id)

        expect(invite(general.employee_id).status).toBe(200)
        expect(rows()).toHaveLength(1)

        cancel('1')
        const old = rows()[0]
        const { invitations } = invite(general.employee_id).data as InterviewersResponse

        expect(invitations.map((item) => item.invitation_id)).toEqual([2])
        expect(rows()).toHaveLength(2)
        expect(rows()[0]).toEqual(old)
    })

    it('마감 공고에도 초대할 수 있다', () => {
        expect(invite(person(3, '일반A').employee_id, 'P-2').status).toBe(200)
        expect(rows()).toHaveLength(1)
    })

    it('초대할 수 없는 사람은 후보에 없고 직접 요청해도 400이며 시트가 그대로다', () => {
        const { accountService, employeeService } = container.cradle
        const blocked = person(3, '차단A')
        writeStatus(container.cradle, blocked.account_id, '차단')
        const deletedAccount = person(3, '삭제계정A')
        accountService.softDelete(deletedAccount.account_id)
        const deletedEmployee = person(3, '삭제직원A')
        employeeService.softDelete(deletedEmployee.employee_id)
        const noAccount = insertEmployee(container.cradle, '계정없음A')
        const removedRole = person(4, '삭제권한A')
        const unknown = person(99, '모름A')
        const ids = [admin, blocked, deletedAccount, deletedEmployee, removedRole, unknown].map((item) => item.employee_id)

        expect(candidates().candidates).toEqual([])
        for (const id of [...ids, noAccount, 999]) {
            expect(invite(id).status, String(id)).toBe(400)
        }
        expect(rows()).toEqual([])
    })

    it('없거나 삭제된 공고와 잘못된 값은 400이다', () => {
        const { employee_id } = person(3, '일반A')

        expect(invite(employee_id, 'P-없음').status).toBe(400)
        expect(invite(employee_id, 'P-9').status).toBe(400)
        expect(invite(employee_id, '').status).toBe(400)
        for (const value of [undefined, '2', 0, 1.5]) {
            expect(invite(value).status, String(value)).toBe(400)
        }
        expect(getCandidates('P-없음').status).toBe(400)
        expect(getCandidates('P-9').status).toBe(400)
        expect(rows()).toEqual([])
    })

    it('번호 칸이 잘못된 행이 있으면 초대하지 않고 행 번호를 알려 준다. 취소는 된다', () => {
        const first = person(3, '일반A')
        invite(first.employee_id)
        container.cradle.invitationSheet.append({
            초대_id: '잘못', 공고_id: 'P-1', 참여자_id: '1', 초대자_id: '1', 등록시각: '', 수정시각: '', 삭제시각: '',
        })

        const response = invite(person(3, '일반B').employee_id)

        expect(response.status).toBe(400)
        expect(JSON.stringify(response.data)).toContain('3')
        expect(rows()).toHaveLength(2)
        expect(cancel('1').status).toBe(200)
    })

    it('잠금을 기다리는 동안 대상자가 차단되거나 공고가 삭제되면 400이다', () => {
        const general = person(3, '일반A')
        beforeNextLock(container.cradle.lock, () => writeStatus(container.cradle, general.account_id, '차단'))

        expect(invite(general.employee_id).status).toBe(400)

        const other = person(3, '일반B')
        beforeNextLock(container.cradle.lock, () =>
            container.cradle.postingSheet.update('공고_id', { 공고_id: 'P-1', 삭제시각: '2026-12-22T10:00:00+09:00' }))

        expect(invite(other.employee_id).status).toBe(400)
        expect(rows()).toEqual([])
    })
})

describe('DELETE /admin/invitations', () => {
    it('삭제시각만 적고, 그 사람의 다음 보드 요청은 403이다. 다시 취소하면 아무것도 바뀌지 않는다', () => {
        const general = person(3, '일반A')
        invite(general.employee_id)
        const before = rows()[0]
        takeLogs(container.cradle)

        expect(cancel('1')).toEqual({ status: 200, data: { interviewers: [], invitations: [] } })

        const after = rows()[0]
        expect(after).toEqual({ ...before, 삭제시각: expect.stringContaining('2026-12-22') })
        expect(getBoard(general.token).status).toBe(403)

        const info = vi.spyOn(container.cradle.logger, 'info')
        expect(cancel('1').status).toBe(200)
        expect(rows()).toEqual([after])
        expect(info).not.toHaveBeenCalled()
        info.mockRestore()
    })

    it('같은 공고와 사람의 행이 여러 개면 모두 취소하고 다른 공고와 다른 사람의 초대는 그대로다', () => {
        const general = person(3, '일반A')
        const other = person(3, '일반B')
        const { cradle } = container
        insertInvitation(cradle, 'P-1', general.employee_id)
        insertInvitation(cradle, 'P-1', general.employee_id)
        insertInvitation(cradle, 'P-2', general.employee_id)
        insertInvitation(cradle, 'P-1', other.employee_id)

        const { invitations } = cancel('2').data as InterviewersResponse

        expect(invitations.map((item) => item.name)).toEqual(['일반B'])
        expect(rows().map((row) => row.삭제시각 !== '')).toEqual([true, true, false, false])
    })

    /** 번호를 정해 초대 행을 시트에 바로 넣는다. */
    function appendInvitation(id: string, postingId: string, employeeId: number, deletedAt = ''): void {
        container.cradle.invitationSheet.append({
            초대_id: id, 공고_id: postingId, 참여자_id: String(employeeId), 초대자_id: '1',
            등록시각: '', 수정시각: '', 삭제시각: deletedAt,
        })
    }

    it.each([
        ['같은 공고의 다른 사람', 'P-1', false, ''],
        ['다른 공고의 같은 사람', 'P-2', true, ''],
        ['삭제된 다른 사람의 행', 'P-1', false, '2026-12-21T00:00:00+09:00'],
    ])('같은 번호가 %s을 가리키면 400이고 아무것도 취소하지 않는다', (_name, postingId, samePerson, deletedAt) => {
        const general = person(3, '일반A')
        const other = person(3, '일반B')
        appendInvitation('7', 'P-1', general.employee_id)
        appendInvitation('7', postingId, samePerson ? general.employee_id : other.employee_id, deletedAt)
        const before = rows()
        takeLogs(container.cradle)
        const info = vi.spyOn(container.cradle.logger, 'info')

        expect(cancel('7')).toEqual({
            status: 400,
            data: { code: expect.any(String), message: '초대_id가 겹칩니다. 시트를 확인해 주세요' },
        })
        expect(rows()).toEqual(before)
        expect(info).not.toHaveBeenCalled()
        expect(JSON.stringify(takeLogs(container.cradle))).not.toContain('면접관 초대 취소')
        info.mockRestore()
    })

    it('같은 번호가 모두 같은 공고의 같은 사람이면 모두 취소한다', () => {
        const general = person(3, '일반A')
        appendInvitation('7', 'P-1', general.employee_id)
        appendInvitation('7', 'P-1', general.employee_id)

        expect(cancel('7').status).toBe(200)
        expect(rows().map((row) => row.삭제시각 !== '')).toEqual([true, true])
    })

    it('없는 번호와 잘못된 번호는 400이다', () => {
        for (const id of ['999', '', 'abc', '0']) {
            expect(cancel(id).status, id).toBe(400)
        }
    })
})

describe('GET /admin/invitations/candidates', () => {
    it('초대된 사람과 메일, 권한 없이 가나다순으로 준다', () => {
        const c = person(2, '하하')
        const i = person(3, '가가')
        const g = person(3, '나나')
        const invited = person(3, '다다')
        invite(invited.employee_id)

        const data = candidates()

        expect(data.candidates).toEqual([
            { employee_id: i.employee_id, name: '가가', team: '', part: '' },
            { employee_id: g.employee_id, name: '나나', team: '', part: '' },
            { employee_id: c.employee_id, name: '하하', team: '', part: '' },
        ])
        expect(JSON.stringify(data)).not.toContain('@')
    })

    it('최근 초대는 모든 공고에서 최신순, 중복 없이, 후보인 사람만 최대 5명이다', () => {
        const people = ['가', '나', '다', '라', '마', '바', '사'].map((name) => person(3, name).employee_id)
        const [first, second, third, fourth, fifth, sixth, seventh] = people
        for (const id of [first, second, third, fourth, fifth, sixth]) {
            invite(id, 'P-2')
        }
        invite(seventh, 'P-1')
        cancel('6')

        // 일곱째는 이 공고에 이미 초대됐고, 여섯째는 취소했다
        expect(candidates().recent_ids).toEqual([fifth, fourth, third, second, first])

        invite(first, 'P-1')
        cancel('8')
        invite(sixth, 'P-2')
        expect(candidates().recent_ids).toEqual([sixth, fifth, fourth, third, second])
    })
})

describe('권한과 로그', () => {
    it.each([
        ['C레벨', 2],
        ['없앤 권한 4', 4],
        ['일반', 3],
    ])('%s은 세 API 모두 403이고 시트가 그대로다', (_name, roleId) => {
        const { token, employee_id } = person(roleId, '사람A')

        expect(getCandidates('P-1', token)).toEqual(FORBIDDEN)
        expect(invite(employee_id, 'P-1', token)).toEqual(FORBIDDEN)
        expect(cancel('1', token)).toEqual(FORBIDDEN)
        expect(rows()).toEqual([])
    })

    it.each([
        ['GET', '/admin/invitations/candidates'],
        ['POST', '/admin/invitations'],
        ['DELETE', '/admin/invitations'],
    ] as const)('로그인하지 않으면 %s %s는 401이고 controller를 실행하지 않는다', (method, url) => {
        const controller = vi.fn<Handler>()
        const config = { ...filterConfig, routes: { [`${method} ${url}`]: controller } }

        expect(runFilterChain({ method, url }, config).status).toBe(401)
        expect(serverApi({ method, url }).status).toBe(401)
        expect(controller).not.toHaveBeenCalled()
    })

    it.each([
        ['차단되면', () => writeStatus(container.cradle, admin.account_id, '차단')],
        ['권한을 잃으면', () => container.cradle.accountSheet.update('계정_id', { 계정_id: String(admin.account_id), 권한_id: '3' })],
    ])('잠금을 기다리는 동안 관리자가 %s 초대와 취소는 403이다', (_name, lose) => {
        const general = person(3, '일반A')
        const other = person(3, '일반B')
        invite(general.employee_id)
        const before = rows()

        beforeNextLock(container.cradle.lock, lose)
        expect(invite(other.employee_id)).toEqual(FORBIDDEN)
        expect(rows()).toEqual(before)

        // 같은 관리자를 되돌린 뒤 취소도 같은 상황을 만든다
        container.cradle.accountSheet.update('계정_id', { 계정_id: String(admin.account_id), 상태: '활성', 권한_id: '1' })
        beforeNextLock(container.cradle.lock, lose)
        expect(cancel('1')).toEqual(FORBIDDEN)
        expect(rows()).toEqual(before)
    })

    it('invitations는 관리자의 보드 응답에만 있고 interviewers와 순서가 같다', () => {
        const c = person(2, '씨A')
        const i = person(3, '면접관A')
        invite(i.employee_id)
        invite(c.employee_id)

        const data = getBoard(admin.token).data as BoardResponse

        expect(data.interviewers).toEqual(['면접관A', '씨A'])
        expect(data.invitations).toEqual([
            { invitation_id: 1, name: '면접관A', team: '', part: '' },
            { invitation_id: 2, name: '씨A', team: '', part: '' },
        ])
        for (const token of [c.token, i.token]) {
            expect(getBoard(token).data).not.toHaveProperty('invitations')
        }
    })

    it('로그에는 번호만 남긴다', () => {
        const general = person(3, '일반A')
        takeLogs(container.cradle)
        const info = vi.spyOn(container.cradle.logger, 'info')

        invite(general.employee_id)
        invite(general.employee_id)
        cancel('1')

        expect(info.mock.calls).toEqual([
            [`면접관 초대: 공고 P-1, 직원 ${general.employee_id}번`],
            [`면접관 초대 취소: 공고 P-1, 직원 ${general.employee_id}번`],
        ])
        const messages = JSON.stringify(takeLogs(container.cradle))
        for (const secret of ['일반A', '관리자A', '@', 'example.com']) {
            expect(messages, secret).not.toContain(secret)
        }
        info.mockRestore()
    })
})
