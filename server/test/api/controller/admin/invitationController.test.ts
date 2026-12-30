import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateInvitationResponse, InterviewersResponse } from '../../../../src/api/dto/admin/invitationDto.ts'
import type { BoardResponse, PostingListResponse } from '../../../../src/api/dto/postingDto.ts'
import { runFilterChain } from '../../../../src/api/filter/filterChain.ts'
import type { ApiResponse, Handler } from '../../../../src/api/types.ts'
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

const emailOf = ({ employee_id }: Person) => `user${employee_id}@example.com`

const post = (data: Record<string, unknown>, token: string | undefined = admin.token) =>
    serverApi({ method: 'POST', url: '/admin/invitations', token, data: { posting_id: 'P-1', ...data } })

const invite = (email: unknown, postingId: unknown = 'P-1', token: string | undefined = admin.token) =>
    post({ posting_id: postingId, email }, token)

const resultOf = (data: Record<string, unknown>) => {
    const response = post(data)
    expect(response.status).toBe(200)
    return response.data as CreateInvitationResponse
}

/** 직원, 직원_계정, 면접관_초대 탭의 모든 행. */
const sheets = () => {
    const { employeeSheet, accountSheet, invitationSheet } = container.cradle
    return [employeeSheet, accountSheet, invitationSheet].map((sheet) => sheet.read().rows.map(({ record }) => record))
}

const badRequest = (message: string) => ({ status: 400, data: { code: expect.any(String), message } })

function block(roleId = 3, name = '차단A'): Person {
    const blocked = person(roleId, name)
    writeStatus(container.cradle, blocked.account_id, '차단')
    return blocked
}

const cancel = (invitationId: string, token: string | undefined = admin.token) =>
    serverApi({ method: 'DELETE', url: '/admin/invitations', token, params: { invitation_id: invitationId } })

const getCandidates = (token: string | undefined = admin.token) =>
    serverApi({ method: 'GET', url: '/admin/invitations/candidates', token })

const getBoard = (token: string, postingId = 'P-1') =>
    serverApi({ method: 'GET', url: '/postings/board', token, params: { posting_id: postingId } })

describe('초대받은 사람의 화면', () => {
    it('초대받은 일반의 보드에는 연봉, 메모, 메일 값이 없다', () => {
        const general = person(3, '일반A')
        invite(emailOf(general))

        const data = getBoard(general.token).data as BoardResponse

        expect(Object.keys(data)).toEqual(['posting', 'interviewer_count', 'applicants'])
        expect(data.interviewer_count).toBe(1)
        const text = JSON.stringify(data)
        for (const secret of ['비밀', '@', 'desired_salary', 'memo', 'email', 'invitation', '일반A']) {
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
        invite(emailOf(general), 'P-2')

        const { postings } = serverApi({ method: 'GET', url: '/postings', token: general.token }).data as PostingListResponse

        expect(postings.map((posting) => [posting.posting_id, posting.can_view_applicants, posting.stage_counts !== undefined]))
            .toEqual([['P-1', false, false], ['P-2', true, true]])
    })
})

describe('POST /admin/invitations: 판단 표', () => {
    it.each([
        ['빈 값', ''], ['빈칸', '   '], ['@ 없음', 'abc'], ['점 없는 도메인', 'a@b'], ['가운데 빈칸', 'a b@example.com'],
        ['숫자', 1], ['없음', undefined],
    ])('1. 이메일이 %s이면 400이고 시트가 그대로다', (_name, email) => {
        const before = sheets()

        expect(invite(email)).toEqual(badRequest('이메일 형식이 올바르지 않아요'))
        expect(sheets()).toEqual(before)
    })

    it.each(['P-없음', 'P-9'])('2. 없거나 삭제된 공고(%s)는 400이고 시트가 그대로다', (postingId) => {
        const email = emailOf(person(3, '일반A'))
        const before = sheets()

        for (const value of [email, 'new@example.com']) {
            expect(post({ posting_id: postingId, email: value, confirm: 'REGISTER' })).toEqual(badRequest('공고가 없습니다'))
        }
        expect(sheets()).toEqual(before)
    })

    /** 확인한 것이 무엇이든 같은 문구로 거부하고 세 탭이 그대로인지 확인한다. */
    function expectRejected(target: Person, message: string): void {
        const before = sheets()

        for (const confirm of [undefined, 'REGISTER', 'ACTIVATE', 'ACTIVATE_ONLY']) {
            expect(post({ email: emailOf(target), confirm, account_id: target.account_id }), String(confirm))
                .toEqual(badRequest(message))
        }
        expect(sheets()).toEqual(before)
    }

    it.each([
        ['삭제된 계정', () => {
            const target = person(3, '삭제A')
            container.cradle.accountService.softDelete(target.account_id)
            return target
        }],
        ['직원이 삭제된 계정', () => {
            const target = person(3, '삭제A')
            container.cradle.employeeService.softDelete(target.employee_id)
            return target
        }],
        ['직원이 삭제된 차단 계정', () => {
            const target = block()
            container.cradle.employeeService.softDelete(target.employee_id)
            return target
        }],
        ['직원이 삭제된 관리자 계정', () => {
            const target = person(1, '삭제A')
            container.cradle.employeeService.softDelete(target.employee_id)
            return target
        }],
        ['직원 행이 없는 계정', () => {
            const target = person(3, '삭제A')
            container.cradle.employeeSheet.delete('직원_id', [String(target.employee_id)])
            return target
        }],
    ])('3. %s은 퇴사하거나 삭제된 사람이다', (_name, make) => {
        expectRejected(make(), '퇴사했거나 삭제된 사람은 초대할 수 없어요')
    })

    it('3. 같은 메일의 삭제된 계정과 활성 계정이 함께 있으면 활성 계정으로 초대한다', () => {
        const old = person(3, '예전A')
        const { accountService } = container.cradle
        accountService.softDelete(old.account_id)
        const employeeId = insertEmployee(container.cradle, '새A')
        accountService.create({ employee_id: employeeId, email: emailOf(old), role_id: 3 })

        expect(resultOf({ email: emailOf(old) })).toMatchObject({ result: 'INVITED' })
        expect(rows().map((row) => row.참여자_id)).toEqual([String(employeeId)])
    })

    it('4. 활성 관리자는 초대하지 않는다', () => {
        expectRejected(person(1, '관리자B'), '관리자는 초대하지 않아도 볼 수 있어요')
    })

    it('5. 차단된 관리자는 활성으로 바꾸지 않는다', () => {
        expectRejected(block(1), '차단된 관리자 계정이에요. 사용자 관리에서 확인해 주세요')
    })

    it.each([4, 99])('6. 권한 번호 %i은 초대하지 않는다. 차단돼 있어도 같다', (roleId) => {
        const message = '권한이 올바르지 않은 계정이에요. 사용자 관리에서 확인해 주세요'
        expectRejected(person(roleId, '모름A'), message)
        expectRejected(block(roleId, '모름B'), message)
    })

    it('7. 차단된 사람은 먼저 묻고, ACTIVATE면 초대하고 활성으로 바꿔 로그인할 수 있다', () => {
        const target = block(2)
        container.cradle.accountSheet.update('계정_id', { 계정_id: String(target.account_id), sub: 'sub-1' })
        const before = sheets()

        expect(post({ email: ` ${emailOf(target).toUpperCase()} ` })).toEqual({
            status: 200,
            data: { result: 'BLOCKED', account_id: target.account_id, name: '차단A', email: emailOf(target) },
        })
        expect(sheets()).toEqual(before)

        expect(resultOf({ email: emailOf(target), confirm: 'ACTIVATE', account_id: target.account_id })).toEqual({
            result: 'INVITED', invitations: [{ invitation_id: 1, name: '차단A', email: emailOf(target) }],
        })
        expect(rows()).toHaveLength(1)
        expect(container.cradle.accountService.findById(target.account_id))
            .toMatchObject({ status: 'ACTIVE', role_id: 2, sub: 'sub-1' })
        expect(getBoard(target.token).status).toBe(200)
    })

    it('8. 차단됐고 이미 초대된 사람은 먼저 묻고, ACTIVATE_ONLY면 상태만 바꾼다', () => {
        const target = block()
        insertInvitation(container.cradle, 'P-1', target.employee_id)
        const before = sheets()
        const notice = { result: 'BLOCKED_INVITED', account_id: target.account_id, name: '차단A', email: emailOf(target) }

        expect(resultOf({ email: emailOf(target) })).toEqual(notice)
        expect(sheets()).toEqual(before)

        expect(resultOf({ email: emailOf(target), confirm: 'ACTIVATE_ONLY', account_id: target.account_id }))
            .toMatchObject({ result: 'ACTIVATED', invitations: [{ name: '차단A' }] })
        expect(rows()).toEqual(before[2])
        expect(container.cradle.accountService.findById(target.account_id)!.status).toBe('ACTIVE')
    })

    it('9. 이미 초대된 사람은 목록과 함께 알리고 쓰지 않는다. 취소한 뒤에는 새 행을 만든다', () => {
        const general = person(3, '일반A')
        invite(emailOf(general))
        const before = sheets()

        for (const confirm of [undefined, 'REGISTER', 'ACTIVATE', 'ACTIVATE_ONLY']) {
            expect(resultOf({ email: emailOf(general), confirm, account_id: general.account_id })).toEqual({
                result: 'ALREADY_INVITED', invitations: [{ invitation_id: 1, name: '일반A', email: emailOf(general) }],
            })
        }
        expect(sheets()).toEqual(before)

        cancel('1')
        const old = rows()[0]

        expect(resultOf({ email: emailOf(general) })).toMatchObject({ result: 'INVITED', invitations: [{ invitation_id: 2 }] })
        expect(rows()).toHaveLength(2)
        expect(rows()[0]).toEqual(old)
    })

    it.each([2, 3])('10. 활성인 권한 %i은 바로 초대한다. 초대 탭에만 쓰고 초대자는 로그인한 관리자다', (roleId) => {
        const target = person(roleId, '사람A')
        const [employees, accounts] = sheets()

        const response = post({ email: `  ${emailOf(target).toUpperCase()} `, inviter_id: 999 })

        expect(response).toEqual({
            status: 200,
            data: { result: 'INVITED', invitations: [{ invitation_id: 1, name: '사람A', email: emailOf(target) }] },
        })
        expect(sheets()).toEqual([employees, accounts, [{
            초대_id: '1', 공고_id: 'P-1', 참여자_id: String(target.employee_id), 초대자_id: String(admin.employee_id),
            등록시각: expect.stringContaining('2026-12-22'), 수정시각: expect.stringContaining('2026-12-22'), 삭제시각: '',
        }]])
    })

    it('10. 마감 공고에도 초대한다. 활성 직원에게 REGISTER나 ACTIVATE를 보내면 초대만 한다', () => {
        const general = person(3, '일반A')
        const other = person(3, '일반B')
        const [employees, accounts] = sheets()

        expect(invite(emailOf(general), 'P-2').status).toBe(200)
        expect(resultOf({ email: emailOf(general), confirm: 'REGISTER' })).toMatchObject({ result: 'INVITED' })
        expect(resultOf({ email: emailOf(other), confirm: 'ACTIVATE', account_id: other.account_id }))
            .toMatchObject({ result: 'INVITED' })
        expect(sheets().slice(0, 2)).toEqual([employees, accounts])
    })

    it('11. 처음 보는 이메일은 먼저 알리고 쓰지 않는다. 번호도 쓰지 않는다', () => {
        const before = sheets()

        for (const [email, isCompany] of [['a@abtbeauty.com', true], ['A@ABTBEAUTY.COM', true], ['a@example.com', false]]) {
            expect(resultOf({ email })).toEqual({ result: 'NOT_REGISTERED', is_company_email: isCompany })
        }
        expect(sheets()).toEqual(before)
        expect(resultOf({ email: 'a@example.com', confirm: 'REGISTER' })).toMatchObject({
            invitations: [{ invitation_id: 1 }],
        })
        expect(sheets()[0].at(-1)!.직원_id).toBe(String(admin.employee_id + 1))
    })

    it('11. REGISTER면 세 탭에 한 행씩 만들고, 그 사람은 연봉 없는 보드를 본다', () => {
        const before = sheets().map((records) => records.length)

        const data = resultOf({ email: ' New@Example.com ', confirm: 'REGISTER' })

        expect(data).toEqual({ result: 'INVITED', invitations: [{ invitation_id: 1, name: '', email: 'new@example.com' }] })
        const [employees, accounts, invitations] = sheets()
        expect([employees.length, accounts.length, invitations.length]).toEqual(before.map((count) => count + 1))
        const employee = employees.at(-1)!
        const account = accounts.at(-1)!
        expect(employee).toMatchObject({ 사번: '', 성명: '', 팀: '', 삭제시각: '' })
        expect(account).toMatchObject({ 직원_id: employee.직원_id, 이메일: 'new@example.com', 권한_id: '3', 상태: '활성', sub: '' })
        expect(invitations.at(-1)).toMatchObject({ 참여자_id: employee.직원_id, 초대자_id: String(admin.employee_id) })

        const token = container.cradle.sessionService.create(Number(account.계정_id)).accessToken
        const response = getBoard(token)
        expect(response.status).toBe(200)
        expect(JSON.stringify(response)).not.toContain('desired_salary')
        expect(JSON.stringify(response)).not.toContain('@')

        // 취소해도 멤버로는 남는다
        cancel('1')
        expect(sheets().slice(0, 2)).toEqual([employees, accounts])
    })
})

describe('초대 취소 뒤에 남는 것', () => {
    it('활성으로 바꾸고 초대한 사람을 취소해도 직원과 계정은 그대로이고 계속 활성이다', () => {
        const target = block()
        const [employees] = sheets()
        resultOf({ email: emailOf(target), confirm: 'ACTIVATE', account_id: target.account_id })
        const [, accounts] = sheets()

        expect(cancel('1').status).toBe(200)

        expect(sheets().slice(0, 2)).toEqual([employees, accounts])
        expect(container.cradle.accountService.findById(target.account_id)!.status).toBe('ACTIVE')
        expect(getBoard(target.token).status).toBe(403)
    })
})

describe('POST /admin/invitations: 확인한 것만 하기', () => {
    it('안내와 상태가 다르면 지금 상태의 새 안내를 돌려주고 쓰지 않는다', () => {
        const blocked = block()
        const invited = block(3, '차단B')
        insertInvitation(container.cradle, 'P-1', invited.employee_id)
        const before = sheets()
        const data = (confirm: string, email: string, account_id?: number) => resultOf({ email, confirm, account_id }).result

        expect(data('REGISTER', emailOf(blocked))).toBe('BLOCKED')
        expect(data('REGISTER', emailOf(invited))).toBe('BLOCKED_INVITED')
        expect(data('ACTIVATE', 'none@example.com', blocked.account_id)).toBe('NOT_REGISTERED')
        expect(data('ACTIVATE_ONLY', 'none@example.com', blocked.account_id)).toBe('NOT_REGISTERED')
        expect(data('ACTIVATE', emailOf(invited), invited.account_id)).toBe('BLOCKED_INVITED')
        expect(data('ACTIVATE_ONLY', emailOf(blocked), blocked.account_id)).toBe('BLOCKED')
        expect(resultOf({ email: emailOf(blocked), confirm: 'ACTIVATE', account_id: 999 }))
            .toMatchObject({ result: 'BLOCKED', account_id: blocked.account_id })
        expect(resultOf({ email: emailOf(invited), confirm: 'ACTIVATE_ONLY', account_id: 999 }))
            .toMatchObject({ result: 'BLOCKED_INVITED', account_id: invited.account_id })
        expect(sheets()).toEqual(before)
    })

    it('ACTIVATE_ONLY를 보냈는데 활성이고 초대되지 않았으면 400이고 쓰지 않는다', () => {
        const general = person(3, '일반A')
        const before = sheets()

        expect(post({ email: emailOf(general), confirm: 'ACTIVATE_ONLY', account_id: general.account_id }))
            .toEqual(badRequest('그사이 상태가 바뀌었어요. 다시 확인해 주세요'))
        expect(sheets()).toEqual(before)
    })

    it('모르는 confirm, account_id가 없거나 잘못된 확인, 잘못된 posting_id는 400이다', () => {
        const target = block()
        const email = emailOf(target)
        const before = sheets()

        for (const confirm of ['YES', '', null, 1]) {
            expect(post({ email, confirm, account_id: target.account_id }).status, String(confirm)).toBe(400)
        }
        for (const confirm of ['ACTIVATE', 'ACTIVATE_ONLY']) {
            for (const account_id of [undefined, '2', 0, 1.5]) {
                expect(post({ email, confirm, account_id }).status, `${confirm} ${account_id}`).toBe(400)
            }
        }
        expect(invite(email, '').status).toBe(400)
        expect(sheets()).toEqual(before)
    })

    it('잠금을 기다리는 동안 차단되면 묻고, 공고가 삭제되면 400이다', () => {
        const general = person(3, '일반A')
        beforeNextLock(container.cradle.lock, () => writeStatus(container.cradle, general.account_id, '차단'))

        expect(resultOf({ email: emailOf(general) }).result).toBe('BLOCKED')

        const other = person(3, '일반B')
        beforeNextLock(container.cradle.lock, () =>
            container.cradle.postingSheet.update('공고_id', { 공고_id: 'P-1', 삭제시각: '2026-12-22T10:00:00+09:00' }))

        expect(invite(emailOf(other)).status).toBe(400)
        expect(rows()).toEqual([])
    })

    it.each([
        ['직원', () => container.cradle.employeeSheet, '직원_id'],
        ['직원_계정', () => container.cradle.accountSheet, '계정_id'],
        ['면접관_초대', () => container.cradle.invitationSheet, '초대_id'],
    ])('%s 탭에 번호가 잘못된 행이 있으면 등록하지 않고 고칠 위치를 알린다', (name, sheet, column) => {
        sheet().append({ [column]: '잘못', 이메일: 'bad@example.com', 삭제시각: '' })
        const before = sheets()

        const response = post({ email: 'new@example.com', confirm: 'REGISTER' })

        expect(response.status).toBe(400)
        expect((response.data as { message: string }).message).toContain(`'${name}' 탭`)
        expect((response.data as { message: string }).message).toContain(column)
        expect(sheets()).toEqual(before)
    })

    it('초대 탭에 번호가 잘못된 행이 있으면 등록된 사람도 초대하지 않는다. 취소는 된다', () => {
        invite(emailOf(person(3, '일반A')))
        container.cradle.invitationSheet.append({
            초대_id: '잘못', 공고_id: 'P-1', 참여자_id: '1', 초대자_id: '1', 등록시각: '', 수정시각: '', 삭제시각: '',
        })

        expect(invite(emailOf(person(3, '일반B'))).status).toBe(400)
        expect(rows()).toHaveLength(2)
        expect(cancel('1').status).toBe(200)
    })
})

describe('호출당 시트를 읽고 쓰는 횟수', () => {
    /** 로그를 뺀 탭의 읽기와 쓰기를 센다. 번호를 매기는 저장은 탭과 sequences를 읽고, sequences와 행을 쓴다. */
    function count(task: () => ApiResponse): [number, number] {
        const { employeeSheet, accountSheet, invitationSheet, postingSheet, applicantSheet, roleSheet } = container.cradle
        let reads = 0
        let writes = 0
        for (const sheet of [employeeSheet, accountSheet, invitationSheet, postingSheet, applicantSheet, roleSheet]) {
            const { read, readColumns, insert, update, updateRow } = sheet
            vi.spyOn(sheet, 'readColumns').mockImplementation((columns) => {
                reads += 1
                return readColumns(columns)
            })
            vi.spyOn(sheet, 'read').mockImplementation(() => {
                reads += 1
                return read()
            })
            vi.spyOn(sheet, 'insert').mockImplementation((column, record) => {
                reads += 2
                writes += 2
                return insert(column, record)
            })
            vi.spyOn(sheet, 'update').mockImplementation((column, record) => {
                reads += 1
                writes += 1
                update(column, record)
            })
            vi.spyOn(sheet, 'updateRow').mockImplementation((rowNumber, record) => {
                reads += 1
                writes += 1
                updateRow(rowNumber, record)
            })
        }
        expect(task().status).toBe(200)
        vi.restoreAllMocks()
        return [reads, writes]
    }

    it('명세의 표와 같다', () => {
        const general = person(3, '일반A')
        const blocked = block()
        const blockedInvited = block(3, '차단B')
        insertInvitation(container.cradle, 'P-1', blockedInvited.employee_id)
        const activate = (target: Person, confirm: string) =>
            post({ email: emailOf(target), confirm, account_id: target.account_id })

        expect(count(() => invite(emailOf(general)))).toEqual([11, 2])
        expect(count(() => invite(emailOf(general)))).toEqual([9, 0])
        expect(count(() => invite('new@example.com'))).toEqual([4, 0])
        expect(count(() => post({ email: 'new@example.com', confirm: 'REGISTER' }))).toEqual([20, 6])
        expect(count(() => invite(emailOf(blocked)))).toEqual([6, 0])
        expect(count(() => activate(blocked, 'ACTIVATE'))).toEqual([16, 3])
        expect(count(() => activate(blockedInvited, 'ACTIVATE_ONLY'))).toEqual([13, 1])
        expect(count(() => cancel('2'))).toEqual([7, 1])
        // 로그인 확인까지 넣은 횟수
        expect(count(() => getCandidates())).toEqual([3, 0])
        expect(count(() => getBoard(admin.token))).toEqual([6, 0])
    })
})

describe('GET /admin/invitations/candidates', () => {
    it('활성인 C레벨과 일반의 이름과 이메일만 준다. 이미 초대된 사람도 있다', () => {
        const { accountService, employeeService } = container.cradle
        const c = person(2, '씨A')
        const invited = person(3, '초대A')
        invite(emailOf(invited))
        post({ email: 'nameless@example.com', confirm: 'REGISTER' })
        person(1, '관리자B')
        block()
        person(4, '삭제권한A')
        person(99, '모름A')
        accountService.softDelete(person(3, '삭제계정A').account_id)
        employeeService.softDelete(person(3, '삭제직원A').employee_id)

        expect(getCandidates()).toEqual({
            status: 200,
            data: {
                candidates: [
                    { name: '씨A', email: emailOf(c) },
                    { name: '초대A', email: emailOf(invited) },
                    { name: '', email: 'nameless@example.com' },
                ],
            },
        })
    })

    it('추천할 사람이 없으면 빈 목록이다', () => {
        expect(getCandidates()).toEqual({ status: 200, data: { candidates: [] } })
    })

    it('시트를 바꾸지 않고 로그에 이름과 이메일을 남기지 않는다', () => {
        person(3, '일반A')
        const before = sheets()
        takeLogs(container.cradle)

        expect(getCandidates().status).toBe(200)

        expect(sheets()).toEqual(before)
        const messages = JSON.stringify(takeLogs(container.cradle))
        for (const secret of ['일반A', '관리자A', '@', 'example.com']) {
            expect(messages, secret).not.toContain(secret)
        }
    })
})

describe('DELETE /admin/invitations', () => {
    it('삭제시각만 적고, 그 사람의 다음 보드 요청은 403이다. 다시 취소하면 아무것도 바뀌지 않는다', () => {
        const general = person(3, '일반A')
        invite(emailOf(general))
        const before = rows()[0]
        takeLogs(container.cradle)

        expect(cancel('1')).toEqual({ status: 200, data: { invitations: [] } })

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

describe('권한과 로그', () => {
    it.each([
        ['C레벨', 2],
        ['없앤 권한 4', 4],
        ['일반', 3],
    ])('%s은 세 API 모두 403이고 시트가 그대로다', (_name, roleId) => {
        const target = person(roleId, '사람A')
        const before = sheets()

        // 등록된 이메일인지 알 수 없게 같은 응답이다
        expect(invite(emailOf(target), 'P-1', target.token)).toEqual(FORBIDDEN)
        expect(invite('new@example.com', 'P-1', target.token)).toEqual(FORBIDDEN)
        expect(cancel('1', target.token)).toEqual(FORBIDDEN)
        // FORBIDDEN에는 코드와 문구만 있어 이름과 이메일이 없다
        expect(getCandidates(target.token)).toEqual(FORBIDDEN)
        expect(sheets()).toEqual(before)
    })

    it.each([
        ['POST', '/admin/invitations'],
        ['GET', '/admin/invitations/candidates'],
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
        invite(emailOf(general))
        const before = rows()

        beforeNextLock(container.cradle.lock, lose)
        expect(invite(emailOf(other))).toEqual(FORBIDDEN)
        expect(rows()).toEqual(before)

        // 같은 관리자를 되돌린 뒤 취소도 같은 상황을 만든다
        container.cradle.accountSheet.update('계정_id', { 계정_id: String(admin.account_id), 상태: '활성', 권한_id: '1' })
        beforeNextLock(container.cradle.lock, lose)
        expect(cancel('1')).toEqual(FORBIDDEN)
        expect(rows()).toEqual(before)
    })

    it('invitations와 메일은 관리자의 보드에만 있고, 성명이 빈 면접관이 있어도 다른 응답에는 @가 없다', () => {
        const c = person(2, '씨A')
        const i = person(3, '면접관A')
        invite(emailOf(i))
        invite(emailOf(c))
        post({ email: 'nameless@example.com', confirm: 'REGISTER' })
        // 같은 사람의 두 번째 행과 삭제된 직원은 세지 않는다
        insertInvitation(container.cradle, 'P-1', i.employee_id)
        const gone = person(3, '퇴사A')
        insertInvitation(container.cradle, 'P-1', gone.employee_id)
        container.cradle.employeeService.softDelete(gone.employee_id)

        const data = getBoard(admin.token).data as BoardResponse

        expect(data.invitations).toEqual([
            { invitation_id: 1, name: '면접관A', email: emailOf(i) },
            { invitation_id: 2, name: '씨A', email: emailOf(c) },
            { invitation_id: 3, name: '', email: 'nameless@example.com' },
        ])
        expect(data.interviewer_count).toBe(3)
        expect(data).not.toHaveProperty('interviewers')
        for (const token of [c.token, i.token]) {
            const other = getBoard(token).data as BoardResponse
            expect(other.interviewer_count).toBe(3)
            expect(other).not.toHaveProperty('invitations')
            expect(other).not.toHaveProperty('interviewers')
            const text = JSON.stringify(other)
            for (const secret of ['@', '면접관A', '씨A']) {
                expect(text, secret).not.toContain(secret)
            }
        }
    })

    it('로그에는 번호만 남기고, 저장한 것이 없으면 남기지 않는다', () => {
        const general = person(3, '일반A')
        const blocked = block()
        takeLogs(container.cradle)
        const info = vi.spyOn(container.cradle.logger, 'info')

        invite(emailOf(general))
        invite(emailOf(general))
        invite(emailOf(blocked))
        invite('new@example.com')
        post({ email: emailOf(blocked), confirm: 'ACTIVATE', account_id: blocked.account_id })
        post({ email: 'new@example.com', confirm: 'REGISTER' })
        cancel('1')

        expect(info.mock.calls).toEqual([
            [`면접관 초대: 공고 P-1, 직원 ${general.employee_id}번`],
            [`상태 변경: 계정 ${blocked.account_id}번, 차단 → 활성`],
            [`면접관 초대: 공고 P-1, 직원 ${blocked.employee_id}번`],
            [`사용자 등록: 계정 ${blocked.account_id + 1}번`],
            [`면접관 초대: 공고 P-1, 직원 ${blocked.employee_id + 1}번`],
            [`면접관 초대 취소: 공고 P-1, 직원 ${general.employee_id}번`],
        ])
        const messages = JSON.stringify(takeLogs(container.cradle))
        for (const secret of ['일반A', '차단A', '관리자A', '@', 'example.com']) {
            expect(messages, secret).not.toContain(secret)
        }
        info.mockRestore()
    })

})
