import { beforeEach, describe, expect, it, vi } from 'vitest'
import { runFilterChain } from '../../../../src/api/filter/filterChain.ts'
import type { ApplicantResponse, BoardResponse, PostingListResponse } from '../../../../src/api/dto/postingDto.ts'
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

/** 오늘(가짜 시계)은 2026-12-22. */
const FULL_VALUES = {
    posting_id: 'P-1',
    name: '비밀이름',
    applied_on: '2026-12-20',
    email: 'applicant@example.com',
    career_summary: '- 비밀경력 3년\n+ 둘째 줄',
    resume_link: 'https://example.com/secret-resume',
    portfolio_link: 'https://example.com/secret-portfolio',
    desired_salary: '4500',
    memo: '@비밀메모',
}

const EMPTY_VALUES = {
    ...FULL_VALUES,
    name: '지원자',
    email: '',
    career_summary: '',
    resume_link: '',
    portfolio_link: '',
    desired_salary: '',
    memo: '',
}

describe('POST /admin/applicants', () => {
    let adminId: number
    let adminToken: string

    beforeEach(() => {
        const { cradle } = registerFakes(container)
        insertPosting(cradle, { posting_id: 'P-1', title: '진행 공고', status: '진행' })
        insertPosting(cradle, { posting_id: 'P-2', title: '마감 공고', status: '마감'.normalize('NFD') })
        insertPosting(cradle, { posting_id: 'P-9', title: '삭제 공고', deleted_at: '2026-12-20T00:00:00+09:00' })
        ;({ account_id: adminId, token: adminToken } = login(1))
    })

    function login(roleId: number, invitedTo: string[] = []): { account_id: number, token: string } {
        const { accountService, sessionService } = container.cradle
        const employeeId = insertEmployee(container.cradle)
        invitedTo.forEach((postingId) => insertInvitation(container.cradle, postingId, employeeId))
        const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
        return { account_id, token: sessionService.create(account_id).accessToken }
    }

    const create = (data: unknown, token: string | undefined = adminToken) =>
        serverApi({ method: 'POST', url: '/admin/applicants', token, data })

    const rows = () => ({
        applicants: container.cradle.applicantSheet.read().rows.map(({ record }) => record),
        histories: container.cradle.stageHistorySheet.read().rows.map(({ record }) => record),
    })

    function board(token = adminToken): BoardResponse {
        const response = serverApi({ method: 'GET', url: '/postings/board', token, params: { posting_id: 'P-1' } })
        expect(response.status).toBe(200)
        return response.data as BoardResponse
    }

    it('지원자에 서류접수 한 행, 단계_이력에 한 행이 생기고 보드의 지원자와 같은 모양을 돌려준다', () => {
        const response = create(FULL_VALUES)

        expect(response.status).toBe(200)
        const { applicants, histories } = rows()
        const at = applicants[0].등록시각
        expect(applicants).toEqual([{
            지원자_id: '1',
            이름: '비밀이름',
            공고_id: 'P-1',
            지원일: '2026-12-20',
            현재_단계: '서류접수',
            단계_변경시각: at,
            면접_차수: '',
            이메일: 'applicant@example.com',
            경력_요약: '- 비밀경력 3년\n+ 둘째 줄',
            포트폴리오_링크: 'https://example.com/secret-portfolio',
            이력서_링크: 'https://example.com/secret-resume',
            희망_연봉: '4500',
            메모: '@비밀메모',
            메모_수정시각: at,
            등록시각: at,
            수정시각: at,
            삭제시각: '',
        }])
        expect(histories).toEqual([
            { 이력_id: '1', 지원자_id: '1', 단계: '서류접수', 면접_차수: '', 등록시각: at, 수정시각: at, 삭제시각: '' },
        ])
        expect(response.data).toEqual(board().applicants[0])
        expect(response.data).toMatchObject({
            stage: 'DOCUMENT', days_in_stage: 0, is_overdue: false, interview_round: 1, updated_at: at,
        })
    })

    it('이름과 지원일만 있어도 되고, 앞뒤 공백은 지운다. 같은 이름도 등록한다', () => {
        expect(create({ ...EMPTY_VALUES, name: '  지원자  ', applied_on: ' 2026-12-22 ' }).status).toBe(200)
        expect(create(EMPTY_VALUES).status).toBe(200)

        const { applicants, histories } = rows()
        expect(applicants.map((row) => [row.지원자_id, row.이름, row.지원일, row.메모_수정시각]))
            .toEqual([['1', '지원자', '2026-12-22', ''], ['2', '지원자', '2026-12-20', '']])
        expect(histories.map((row) => row.지원자_id)).toEqual(['1', '2'])
    })

    it('길이와 연봉이 한도와 같으면 저장한다', () => {
        const response = create({
            ...EMPTY_VALUES,
            name: '가'.repeat(50),
            email: `${'a'.repeat(242)}@example.com`,
            career_summary: '가'.repeat(1000),
            resume_link: `https://${'a'.repeat(1992)}`,
            desired_salary: '100000',
            memo: '가'.repeat(200),
        })

        expect(response.status).toBe(200)
    })

    it.each<[string, Record<string, unknown>]>([
        ['이름 없음', { name: '   ' }],
        ['이름 51자', { name: '가'.repeat(51) }],
        ['지원일 없음', { applied_on: '' }],
        ['지원일 형식', { applied_on: '2026.12.20' }],
        ['지원일에 시각', { applied_on: '2026-12-20T00:00:00+09:00' }],
        ['없는 날짜', { applied_on: '2026-02-30' }],
        ['미래 날짜', { applied_on: '2026-12-23' }],
        ['이메일 형식', { email: 'applicant@example' }],
        ['이메일 255자', { email: `${'a'.repeat(243)}@example.com` }],
        ['경력 1001자', { career_summary: '가'.repeat(1001) }],
        ['http 링크', { resume_link: 'http://example.com' }],
        ['javascript 링크', { portfolio_link: 'javascript:alert(1)' }],
        ['링크 2001자', { portfolio_link: `https://${'a'.repeat(1993)}` }],
        ['연봉 0', { desired_salary: '0' }],
        ['연봉 초과', { desired_salary: '100001' }],
        ['연봉 쉼표', { desired_salary: '4,500' }],
        ['연봉 소수', { desired_salary: '45.5' }],
        ['메모 201자', { memo: '가'.repeat(201) }],
        ['메모 두 줄', { memo: '첫 줄\n둘째 줄' }],
        ['= 이름', { name: '=1+1' }],
        ['= 메모(앞 공백)', { memo: '  =A1' }],
        ['= 경력', { career_summary: '=A1' }],
        ['값 누락', { memo: undefined }],
        ['문자열 아님', { desired_salary: 4500 }],
        ['공고_id 없음', { posting_id: undefined }],
        ['없는 공고', { posting_id: 'P-없음' }],
        ['삭제된 공고', { posting_id: 'P-9' }],
        ['마감 공고', { posting_id: 'P-2' }],
    ])('%s이면 400이고 두 탭 모두 그대로다', (_name, values) => {
        expect(create({ ...FULL_VALUES, ...values }).status).toBe(400)
        expect(rows()).toEqual({ applicants: [], histories: [] })
    })

    it.each(['applicantSheet', 'stageHistorySheet'] as const)('%s에 번호 칸이 잘못된 행이 있으면 위치를 알리고 저장하지 않는다', (name) => {
        container.cradle[name].append({ 지원자_id: '하나', 이력_id: '하나' })
        const before = rows()

        const response = create(FULL_VALUES)

        expect(response.status).toBe(400)
        expect((response.data as { message: string }).message).toContain('2행')
        expect(rows()).toEqual(before)
    })

    it('단계_이력 탭이 없으면 등록만 실패하고 아무것도 쓰지 않으며, 보기는 그대로 동작한다', () => {
        insertApplicant(container.cradle, { applicant_id: '1', posting_id: 'P-1', name: '기존', stage: '서류접수' })
        const { stageHistorySheet } = container.cradle
        for (const method of ['read', 'readColumns', 'readRows', 'insert'] as const) {
            vi.spyOn(stageHistorySheet, method).mockImplementation(() => { throw new Error('탭 없음') })
        }
        vi.spyOn(console, 'error').mockImplementation(() => {})
        const before = container.cradle.applicantSheet.read()

        expect(create(FULL_VALUES).status).toBe(500)
        expect(container.cradle.applicantSheet.read()).toEqual(before)
        expect(serverApi({ method: 'GET', url: '/postings', token: adminToken }).status).toBe(200)
        expect(board().applicants).toHaveLength(1)
        vi.restoreAllMocks()
    })

    function failHistoryInsert(): void {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        vi.spyOn(container.cradle.stageHistorySheet, 'insert').mockImplementation(() => { throw new Error('secret-sheet-id') })
    }

    it('이력을 쓰지 못하면 그 지원자에 삭제시각만 적고, 보드와 인원 수가 바뀌지 않는다', () => {
        failHistoryInsert()

        expect(create(FULL_VALUES).status).toBe(500)

        const { applicants, histories } = rows()
        expect(applicants).toHaveLength(1)
        expect(applicants[0]).toMatchObject({ 이름: '비밀이름', 삭제시각: applicants[0].등록시각 })
        expect(histories).toEqual([])
        expect(board().applicants).toEqual([])
        const { postings } = serverApi({ method: 'GET', url: '/postings', token: adminToken }).data as PostingListResponse
        expect(postings.find((posting) => posting.posting_id === 'P-1')!.stage_counts!.DOCUMENT).toBe(0)
        vi.restoreAllMocks()
    })

    it('되돌리는 것까지 실패하면 ERROR 로그에 지원자 번호만 남긴다', () => {
        failHistoryInsert()
        vi.spyOn(container.cradle.applicantSheet, 'update').mockImplementation(() => { throw new Error('secret-sheet-id') })
        const error = vi.spyOn(container.cradle.logger, 'error')

        expect(create(FULL_VALUES).status).toBe(500)

        expect(error.mock.calls[0]).toEqual(['지원자 1번: 단계 이력 저장에 실패했고 되돌리지 못했습니다. 시트에서 삭제시각을 적어 주세요'])
        expect(JSON.stringify(error.mock.calls.map(([message]) => message))).not.toContain('비밀')
        vi.restoreAllMocks()
    })

    it.each([
        ['C레벨', 2],
        ['면접관', 3],
        ['일반', 4],
    ])('%s은 403이고 시트가 그대로다', (_name, roleId) => {
        const { token } = login(roleId, ['P-1'])

        expect(create(FULL_VALUES, token).status).toBe(403)
        expect(rows()).toEqual({ applicants: [], histories: [] })
    })

    it('로그인하지 않으면 401이고 controller를 실행하지 않는다', () => {
        const controller = vi.fn<Handler>()
        const config = { ...filterConfig, routes: { 'POST /admin/applicants': controller } }

        expect(runFilterChain({ method: 'POST', url: '/admin/applicants', data: FULL_VALUES }, config).status).toBe(401)
        expect(controller).not.toHaveBeenCalled()
        expect(serverApi({ method: 'POST', url: '/admin/applicants', data: FULL_VALUES }).status).toBe(401)
        expect(rows()).toEqual({ applicants: [], histories: [] })
    })

    it('잠금을 기다리는 동안 차단된 관리자는 403이고 시트가 그대로다', () => {
        beforeNextLock(container.cradle.lock, () => writeStatus(container.cradle, adminId, '차단'))

        expect(create(FULL_VALUES)).toEqual(FORBIDDEN)
        expect(rows()).toEqual({ applicants: [], histories: [] })
    })

    it('잠금을 기다리는 동안 권한을 잃은 관리자도 403이다', () => {
        const { accountSheet, lock } = container.cradle
        beforeNextLock(lock, () => accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '4' }))

        expect(create(FULL_VALUES)).toEqual(FORBIDDEN)
        expect(rows()).toEqual({ applicants: [], histories: [] })
    })

    it('로그에는 지원자 번호만 남긴다', () => {
        takeLogs(container.cradle)
        const info = vi.spyOn(container.cradle.logger, 'info')
        const debug = vi.spyOn(container.cradle.logger, 'debug')

        create(FULL_VALUES)
        create({ ...FULL_VALUES, desired_salary: '비밀연봉' })

        expect(info.mock.calls).toEqual([['지원자 등록: 지원자 1번']])
        const messages = JSON.stringify([info.mock.calls, debug.mock.calls])
        for (const secret of ['비밀', '@', 'example.com', '4500', 'http']) {
            expect(messages, secret).not.toContain(secret)
        }
        vi.restoreAllMocks()
    })

    it('email과 updated_at은 관리자의 보드 응답에만 있다', () => {
        create(FULL_VALUES)

        expect(board().applicants[0]).toMatchObject({ email: 'applicant@example.com' })
        expect(board().applicants[0]).toHaveProperty('updated_at')
        for (const roleId of [2, 3]) {
            const [applicant] = board(login(roleId, ['P-1']).token).applicants as ApplicantResponse[]

            expect(applicant).not.toHaveProperty('email')
            expect(applicant).not.toHaveProperty('updated_at')
            expect(JSON.stringify(applicant)).not.toContain('applicant@example.com')
        }
    })
})
