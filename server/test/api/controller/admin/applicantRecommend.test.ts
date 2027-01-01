import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApplicantResponse, BoardListResponse, BoardResponse } from '../../../../src/api/dto/postingDto.ts'
import { container } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import {
    beforeNextLock,
    insertApplicant,
    insertEmployee,
    insertInvitation,
    insertPosting,
    registerFakes,
} from '../../../support/fakes.ts'

const AT = '2026-12-01T10:00:00+09:00'

/** 로그에 남으면 안 되는 값. */
const PRIVATE_VALUES = ['비밀이름', 'secret@example.com', '010-9999-8888', '비밀스킬']

let adminId: number
let adminToken: string

/** 관리자, 공고 P-1(지난 공고), P-2(새 공고), P-3(마감), P-9(삭제)와 P-1의 불합격자 1번을 둔다. */
function setUp(): void {
    const { cradle } = registerFakes(container)
    insertPosting(cradle, { posting_id: 'P-1', title: '공고1', status: '진행' })
    insertPosting(cradle, { posting_id: 'P-2', title: '공고2', status: '진행' })
    insertPosting(cradle, { posting_id: 'P-3', title: '마감 공고', status: '마감' })
    insertPosting(cradle, { posting_id: 'P-9', title: '삭제 공고', deleted_at: '2026-12-20T00:00:00+09:00' })
    ;({ account_id: adminId, token: adminToken } = login(1))
    insert('1', {
        name: '비밀이름',
        email: 'secret@example.com',
        phone: '010-9999-8888',
        skills: '비밀스킬, 일본어',
        career_summary: '경력',
        resume_link: 'https://example.com/resume',
        portfolio_link: 'https://example.com/portfolio',
        desired_salary: '4500',
        memo: '메모',
        memo_updated_at: AT,
        interview_round: '2',
    })
}

function insert(applicant_id: string, values: Parameters<typeof insertApplicant>[1] = {}): void {
    insertApplicant(container.cradle, {
        applicant_id,
        posting_id: 'P-1',
        name: `지원자${applicant_id}`,
        applied_on: '2026-11-01',
        stage: '불합격',
        stage_changed_at: AT,
        created_at: AT,
        updated_at: AT,
        ...values,
    })
    container.cradle.applicantSheet.raiseLastNum('지원자_id')
}

function login(roleId: number, invitedTo: string[] = []): { account_id: number, token: string } {
    const { accountService, sessionService } = container.cradle
    const employeeId = insertEmployee(container.cradle)
    invitedTo.forEach((postingId) => insertInvitation(container.cradle, postingId, employeeId))
    const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
    return { account_id, token: sessionService.create(account_id).accessToken }
}

const recommend = (applicant_id: unknown = 1, posting_id: unknown = 'P-2', token: string | undefined = adminToken) =>
    serverApi({ method: 'POST', url: '/admin/applicants/recommend', token, data: { applicant_id, posting_id } })

const sheets = () => ({
    applicants: container.cradle.applicantSheet.read().rows.map(({ record }) => record),
    histories: container.cradle.stageHistorySheet.read().rows.map(({ record }) => record),
})

function board(token: string, postingId: string): BoardResponse {
    const response = serverApi({ method: 'GET', url: '/postings/board', token, params: { posting_id: postingId } })
    expect(response.status).toBe(200)
    return response.data as BoardResponse
}

const invalid = (message: string) => ({ status: 400, data: { code: 'INVALID', message } })

describe('POST /admin/applicants/recommend', () => {
    beforeEach(setUp)

    it('값을 복사한 지원자 한 행과 서류접수 이력 한 행을 남기고, 고른 지원자는 그대로다', () => {
        const before = sheets()

        const response = recommend()

        expect(response.status).toBe(200)
        const { applicants, histories } = sheets()
        const at = applicants[1].등록시각
        expect(applicants).toEqual([...before.applicants, {
            지원자_id: '2',
            이름: '비밀이름',
            공고_id: 'P-2',
            지원일: '2026-12-22',
            현재_단계: '서류접수',
            단계_변경시각: at,
            면접_차수: '',
            이메일: 'secret@example.com',
            경력_요약: '경력',
            포트폴리오_링크: 'https://example.com/portfolio',
            이력서_링크: 'https://example.com/resume',
            희망_연봉: '',
            메모: '',
            메모_수정시각: '',
            등록시각: at,
            수정시각: at,
            삭제시각: '',
            태그: '비밀스킬, 일본어',
            원래_지원자_id: '1',
            전화번호: '010-9999-8888',
        }])
        expect(histories).toEqual([
            { 이력_id: '1', 지원자_id: '2', 단계: '서류접수', 면접_차수: '', 등록시각: at, 수정시각: at, 삭제시각: '' },
        ])
        expect(response.data).toEqual(board(adminToken, 'P-2').applicants[0])
        expect(response.data).toMatchObject({ skills: ['비밀스킬', '일본어'], source_applicant_id: 1, phone: '010-9999-8888' })
    })

    it('이메일과 전화번호가 비었거나 등록 규칙에 맞지 않는 값도 그대로 복사한다', () => {
        insert('2', { email: '', phone: '', resume_link: 'http://example.com' })

        expect(recommend(2).status).toBe(200)

        expect(sheets().applicants.at(-1)).toMatchObject({ 이메일: '', 전화번호: '', 이력서_링크: 'http://example.com' })
    })

    it('같은 요청을 두 번 보내면 두 번째는 400이고 행은 하나만 늘어난다', () => {
        expect(recommend().status).toBe(200)

        expect(recommend()).toEqual(invalid('이미 이 공고에 있는 지원자입니다'))

        expect(sheets().applicants).toHaveLength(2)
        expect(sheets().histories).toHaveLength(1)
    })

    it('잠금을 기다리는 동안 다른 요청이 먼저 추가하면 400이다', () => {
        beforeNextLock(container.cradle.lock, () => { recommend() })

        expect(recommend()).toEqual(invalid('이미 이 공고에 있는 지원자입니다'))
        expect(sheets().applicants).toHaveLength(2)
    })

    it.each(['서류접수', '면접요청', '면접완료', '입사프로세스', '불합격', '모름'])(
        '원래_지원자_id로 이어진 사람이 이 공고에 %s 단계로 있으면 400이다', (stage) => {
            insert('2', { posting_id: 'P-2', stage, source_applicant_id: '1' })
            insert('3', { source_applicant_id: '1' })
            const before = sheets()

            // 2번을 만든 1번, 1번으로 만든 3번 모두 같은 사람이다
            for (const id of [1, 3]) {
                expect(recommend(id)).toEqual(invalid('이미 이 공고에 있는 지원자입니다'))
            }
            expect(sheets()).toEqual(before)
        })

    it('여러 번 이어진 카드도 같은 사람이다', () => {
        insert('2', { source_applicant_id: '1' })
        insert('3', { posting_id: 'P-2', stage: '서류접수', source_applicant_id: '2' })

        expect(recommend(1)).toEqual(invalid('이미 이 공고에 있는 지원자입니다'))
    })

    it('이어진 카드가 삭제됐으면 추가하고, 삭제된 카드 너머로는 따라가지 않는다', () => {
        insert('2', { posting_id: 'P-2', source_applicant_id: '1', deleted_at: AT })
        expect(recommend().status).toBe(200)

        // 10번은 삭제된 11번을 거쳐 1번에서 왔다
        insert('11', { source_applicant_id: '1', deleted_at: AT })
        insert('10', { source_applicant_id: '11' })
        expect(recommend(10).status).toBe(200)
    })

    it('삭제된 같은 원래 카드를 가리키는 두 카드는 같은 사람이다', () => {
        insert('5', { deleted_at: AT })
        insert('6', { source_applicant_id: '5' })
        insert('7', { posting_id: 'P-2', source_applicant_id: '5' })

        expect(recommend(6)).toEqual(invalid('이미 이 공고에 있는 지원자입니다'))
    })

    it('이름, 이메일, 전화번호만 같으면 추가한다', () => {
        insert('2', { posting_id: 'P-2', name: '비밀이름', email: 'secret@example.com', phone: '010-9999-8888' })

        expect(recommend().status).toBe(200)
    })

    it('원래_지원자_id가 서로를 가리켜도 끝나고, 같은 사람으로 본다', () => {
        insert('2', { source_applicant_id: '3' })
        insert('3', { source_applicant_id: '2' })
        insert('4', { source_applicant_id: '3' })

        expect(recommend(4).status).toBe(200)
        expect(recommend(2)).toEqual(invalid('이미 이 공고에 있는 지원자입니다'))
    })

    it.each<[string, number, unknown, string]>([
        ['마감 공고', 1, 'P-3', '마감된 공고에는 등록할 수 없습니다'],
        ['없는 공고', 1, 'P-없음', '공고가 없습니다'],
        ['삭제된 공고', 1, 'P-9', '공고가 없습니다'],
        ['없는 지원자', 99, 'P-2', '지원자가 없습니다'],
        ['삭제된 지원자', 2, 'P-2', '지원자가 없습니다'],
        ['삭제된 공고의 지원자', 3, 'P-2', '공고가 없습니다'],
        ['불합격이 아닌 지원자', 4, 'P-2', '불합격 지원자만 추가할 수 있습니다'],
        ['= 이름', 5, 'P-2', "'='로 시작하는 값은 적을 수 없습니다"],
        ['= 전화번호', 6, 'P-2', "'='로 시작하는 값은 적을 수 없습니다"],
        ['= 스킬', 7, 'P-2', "'='로 시작하는 값은 적을 수 없습니다"],
        ['이 공고의 불합격 카드', 8, 'P-2', '이미 이 공고에 있는 지원자입니다'],
    ])('%s이면 400이고 두 탭이 그대로다', (_name, applicantId, postingId, message) => {
        insert('2', { deleted_at: AT })
        insert('3', { posting_id: 'P-9' })
        insert('4', { stage: '면접완료' })
        insert('5', { name: '=1+1' })
        insert('6', { phone: '=A1' })
        insert('7', { skills: '일본어, =A1' })
        insert('8', { posting_id: 'P-2' })
        const before = sheets()

        expect(recommend(applicantId, postingId)).toEqual(invalid(message))
        expect(sheets()).toEqual(before)
    })

    it.each<[string, unknown, unknown]>([
        ['번호가 문자열', '1', 'P-2'],
        ['번호 0', 0, 'P-2'],
        ['번호 없음', null, 'P-2'],
        ['공고_id 숫자', 1, 2],
        ['공고_id 없음', 1, null],
    ])('%s이면 400이고 두 탭이 그대로다', (_name, applicantId, postingId) => {
        const before = sheets()

        expect(recommend(applicantId, postingId).status).toBe(400)
        expect(sheets()).toEqual(before)
    })

    it('이력을 쓰지 못하면 새 지원자에 삭제시각을 적는다', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        vi.spyOn(container.cradle.stageHistorySheet, 'insert').mockImplementation(() => { throw new Error('실패') })

        expect(recommend().status).toBe(500)

        const { applicants, histories } = sheets()
        expect(applicants[1]).toMatchObject({ 지원자_id: '2', 삭제시각: applicants[1].등록시각 })
        expect(applicants[0].삭제시각).toBe('')
        expect(histories).toEqual([])
        vi.restoreAllMocks()
    })

    it('C레벨과 일반은 403, 로그인하지 않으면 401이고 시트가 그대로다', () => {
        const tokens = [login(2, ['P-1', 'P-2']).token, login(3, ['P-1', 'P-2']).token]
        const before = sheets()

        for (const token of tokens) {
            expect(recommend(1, 'P-2', token).status).toBe(403)
        }
        expect(serverApi({ method: 'POST', url: '/admin/applicants/recommend', data: { applicant_id: 1, posting_id: 'P-2' } }).status)
            .toBe(401)
        expect(sheets()).toEqual(before)
    })

    it('잠금을 기다리는 동안 권한을 잃은 관리자는 403이고 시트가 그대로다', () => {
        const { accountSheet, lock } = container.cradle
        const before = sheets()
        beforeNextLock(lock, () => accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '3' }))

        expect(recommend().status).toBe(403)
        expect(sheets()).toEqual(before)
    })

    it('로그에는 지원자 번호만 남긴다', () => {
        const spies = (['debug', 'info', 'warn', 'warnOnce', 'error'] as const)
            .map((level) => vi.spyOn(container.cradle.logger, level))

        recommend()
        recommend()

        const [, info] = spies
        expect(info.mock.calls).toEqual([['재추천: 지원자 1번 → 지원자 2번']])
        const messages = JSON.stringify(spies.map((spy) => spy.mock.calls))
        for (const secret of PRIVATE_VALUES) {
            expect(messages, secret).not.toContain(secret)
        }
        vi.restoreAllMocks()
    })

    it('추가한 카드를 삭제하면 그 카드에만 삭제시각이 적히고 다시 추가할 수 있다. updated_at이 다르면 400이다', () => {
        const added = recommend().data as ApplicantResponse
        const before = sheets()
        const remove = (updated_at: string) => serverApi({
            method: 'DELETE', url: '/admin/applicants', token: adminToken,
            params: { applicant_id: String(added.applicant_id), updated_at },
        })

        expect(remove(AT).status).toBe(400)
        expect(sheets()).toEqual(before)

        expect(remove(added.updated_at!).status).toBe(200)
        const [source, card] = sheets().applicants
        expect(source).toEqual(before.applicants[0])
        expect(card).toEqual({ ...before.applicants[1], 삭제시각: card.삭제시각 })
        expect(card.삭제시각).not.toBe('')
        expect(recommend().status).toBe(200)
    })
})

describe('지원자 응답의 skills, source_applicant_id, phone', () => {
    beforeEach(() => {
        setUp()
        insert('2', { posting_id: 'P-2', stage: '서류접수', source_applicant_id: '1', skills: '비밀스킬' })
        insert('3', { posting_id: 'P-2', stage: '입사프로세스', skills: '일본어', phone: '010-9999-8888' })
    })

    const get = (url: string, token: string, params?: Record<string, string>) =>
        serverApi({ method: 'GET', url, token, params })

    it('관리자는 세 값을 모두 받고, 전화번호가 빈 행은 빈 문자열이다', () => {
        const [recommended, onboarding] = [2, 3].map((id) =>
            board(adminToken, 'P-2').applicants.find((item) => item.applicant_id === id)!)

        expect(recommended).toMatchObject({ skills: ['비밀스킬'], source_applicant_id: 1, phone: '' })
        expect(onboarding).toMatchObject({ skills: ['일본어'], source_applicant_id: null, phone: '010-9999-8888' })
    })

    it.each([['C레벨', 2], ['일반', 3]])('초대받은 %s은 스킬만 받고, 나머지 두 필드는 없다', (_name, roleId) => {
        const { token } = login(roleId, ['P-2'])
        const { boards } = get('/postings/boards', token).data as BoardListResponse

        for (const data of [board(token, 'P-2'), ...boards]) {
            expect(data.applicants.map((item) => item.skills).sort()).toEqual([['비밀스킬'], ['일본어']])
            for (const item of data.applicants) {
                expect(item).not.toHaveProperty('source_applicant_id')
                expect(item).not.toHaveProperty('phone')
            }
            expect(JSON.stringify(data)).not.toContain('010-9999-8888')
        }
    })

    it.each([['C레벨', 2], ['일반', 3]])('초대받지 않은 %s의 응답에는 스킬이 없고 보드는 403이다', (_name, roleId) => {
        const { token } = login(roleId)

        const responses = [get('/postings', token), get('/postings/boards', token)]

        expect(responses.map((response) => response.status)).toEqual([200, 200])
        expect(JSON.stringify(responses)).not.toContain('비밀스킬')
        expect(JSON.stringify(responses)).not.toContain('skills')
        expect(get('/postings/board', token, { posting_id: 'P-2' }).status).toBe(403)
    })

    it('잘못된 원래_지원자_id는 null이고, 보드가 열리며 지원자 번호만 로그에 남긴다', () => {
        insert('4', { posting_id: 'P-2', stage: '서류접수', name: '비밀이름', source_applicant_id: 'abc' })
        const warnOnce = vi.spyOn(container.cradle.logger, 'warnOnce')

        const card = board(adminToken, 'P-2').applicants.find((item) => item.applicant_id === 4)

        expect(card).toHaveProperty('source_applicant_id', null)
        expect(warnOnce.mock.calls).toEqual([['지원자 4번: 원래_지원자_id 값을 알 수 없습니다']])
        vi.restoreAllMocks()
    })
})

describe('연락처와 전화번호', () => {
    beforeEach(setUp)

    const VALUES = {
        posting_id: 'P-2',
        name: '지원자',
        applied_on: '2026-12-20',
        email: 'a@example.com',
        phone: '010-1234-5678',
        career_summary: '',
        resume_link: '',
        portfolio_link: '',
        desired_salary: '',
        memo: '',
        skills: [],
    }

    const create = (values: Record<string, unknown> = {}) =>
        serverApi({ method: 'POST', url: '/admin/applicants', token: adminToken, data: { ...VALUES, ...values } })

    const put = (url: string, data: Record<string, unknown>) =>
        serverApi({ method: 'PUT', url, token: adminToken, data: { applicant_id: 1, updated_at: AT, ...data } })

    const update = (data: Record<string, unknown>) => put('/admin/applicants', data)

    it('등록하면 전화번호를 그대로 적고, 태그와 원래_지원자_id는 비운다', () => {
        const response = create()

        expect(response.data).toMatchObject({ phone: '010-1234-5678', skills: [], source_applicant_id: null })
        expect(sheets().applicants[1]).toMatchObject({ 전화번호: '010-1234-5678', 태그: '', 원래_지원자_id: '' })
    })

    it.each<[string, Record<string, unknown>, string]>([
        ['이메일이 비면', { email: '  ' }, '이메일을 입력해 주세요'],
        ['전화번호가 비면', { phone: ' ' }, '전화번호를 입력해 주세요'],
        ['둘 다 비면', { email: '', phone: '' }, '이메일을 입력해 주세요'],
        ['전화번호가 없으면', { phone: undefined }, 'phone이(가) 올바르지 않습니다'],
        ['전화번호가 문자열이 아니면', { phone: 1 }, 'phone이(가) 올바르지 않습니다'],
        ['전화번호가 31자면', { phone: '1'.repeat(31) }, '전화번호은(는) 30자까지 적을 수 있습니다'],
        ['전화번호가 =로 시작하면', { phone: '=1' }, "'='로 시작하는 값은 적을 수 없습니다"],
    ])('등록할 때 %s 400이고 두 탭이 그대로다', (_name, values, message) => {
        const before = sheets()

        expect(create(values)).toEqual(invalid(message))
        expect(sheets()).toEqual(before)
    })

    it.each(['1'.repeat(30), '전화 문의'])('전화번호 "%s"는 저장한다', (phone) => {
        expect(create({ phone }).status).toBe(200)
        expect(sheets().applicants[1].전화번호).toBe(phone)
    })

    it('전화번호만 고치면 전화번호와 수정시각만 바뀌고, 태그와 원래_지원자_id는 그대로다', () => {
        container.cradle.applicantSheet.updateRow(2, { 원래_지원자_id: 'abc' })
        const before = sheets().applicants[0]
        const info = vi.spyOn(container.cradle.logger, 'info')

        const response = update({ phone: '010-0000-0000' })

        const after = sheets().applicants[0]
        expect(after).toEqual({ ...before, 전화번호: '010-0000-0000', 수정시각: after.수정시각 })
        expect(response.data).toMatchObject({ phone: '010-0000-0000', skills: ['비밀스킬', '일본어'], source_applicant_id: null })
        expect(info.mock.calls).toEqual([['지원자 수정: 지원자 1번, 전화번호']])
        vi.restoreAllMocks()
    })

    it.each<[string, Record<string, unknown>, string]>([
        ['이메일을 지우면', { email: ' ' }, '이메일을 입력해 주세요'],
        ['전화번호를 지우면', { phone: '' }, '전화번호를 입력해 주세요'],
        ['둘 다 지우면', { email: '', phone: '' }, '이메일을 입력해 주세요'],
        ['전화번호를 31자로 고치면', { phone: '1'.repeat(31) }, '전화번호은(는) 30자까지 적을 수 있습니다'],
        ['전화번호를 =로 고치면', { phone: '=1' }, "'='로 시작하는 값은 적을 수 없습니다"],
        ['전화번호가 문자열이 아니면', { phone: null }, 'phone이(가) 올바르지 않습니다'],
    ])('수정에서 %s 400이고 시트가 그대로다', (_name, values, message) => {
        const before = sheets()

        expect(update(values)).toEqual(invalid(message))
        expect(sheets()).toEqual(before)
    })

    it('전화번호가 빈 지원자는 이름만 고치면 400이고, 전화번호를 함께 보내면 저장한다', () => {
        container.cradle.applicantSheet.updateRow(2, { 전화번호: '' })
        const before = sheets()

        expect(update({ name: '새이름' })).toEqual(invalid('전화번호를 입력해 주세요'))
        expect(sheets()).toEqual(before)
        expect(update({ name: '새이름', phone: '010-0000-0000' }).status).toBe(200)
    })

    it('연락처가 빈 지원자도 메모, 옮기기, 삭제가 되고, 바뀐 것이 없는 수정은 200이다', () => {
        container.cradle.applicantSheet.updateRow(2, { 이메일: '', 전화번호: '' })
        const before = sheets()

        expect(update({ phone: ' ', email: '' }).status).toBe(200)
        expect(sheets()).toEqual(before)

        const memo = put('/admin/applicants/memo', { memo: '새 메모' }).data as ApplicantResponse
        const moved = put('/admin/applicants/stage', { updated_at: memo.updated_at, stage: 'DOCUMENT' }).data as ApplicantResponse
        for (const response of [memo, moved]) {
            expect(response).toMatchObject({ phone: '', skills: ['비밀스킬', '일본어'], source_applicant_id: null })
        }
        expect(sheets().applicants[0]).toMatchObject({ 태그: '비밀스킬, 일본어', 원래_지원자_id: '' })
        const deleted = serverApi({
            method: 'DELETE', url: '/admin/applicants', token: adminToken,
            params: { applicant_id: '1', updated_at: moved.updated_at! },
        })
        expect(deleted.status).toBe(200)
    })
})
