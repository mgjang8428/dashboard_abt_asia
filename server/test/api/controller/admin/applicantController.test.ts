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
    phone: '010-1234-5678',
    career_summary: '- 비밀경력 3년\n+ 둘째 줄',
    resume_link: 'https://example.com/secret-resume',
    portfolio_link: 'https://example.com/secret-portfolio',
    desired_salary: '4500',
    memo: '@비밀메모',
    skills: [] as string[],
}

const EMPTY_VALUES = {
    ...FULL_VALUES,
    name: '지원자',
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
            태그: '',
            원래_지원자_id: '',
            전화번호: '010-1234-5678',
        }])
        expect(histories).toEqual([
            { 이력_id: '1', 지원자_id: '1', 단계: '서류접수', 면접_차수: '', 등록시각: at, 수정시각: at, 삭제시각: '' },
        ])
        expect(response.data).toEqual(board().applicants[0])
        expect(response.data).toMatchObject({
            stage: 'DOCUMENT', days_in_stage: 0, is_overdue: false, interview_round: 1, updated_at: at, memo_updated_at: at,
        })
    })

    it('이름, 지원일, 연락처만 있어도 되고, 앞뒤 공백은 지운다. 같은 이름도 등록한다', () => {
        expect(create({ ...EMPTY_VALUES, name: '  지원자  ', applied_on: ' 2026-12-22 ' }).status).toBe(200)
        const second = create(EMPTY_VALUES)
        expect(second.status).toBe(200)
        expect(second.data).toHaveProperty('memo_updated_at', '')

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

    it.each([
        ['숫자', '4500', '4500'],
        ['글', '회사 내규에 따름', '회사 내규에 따름'],
        ['범위', '4,500 ~ 5,000만원', '4,500 ~ 5,000만원'],
        ['쉼표가 있는 금액', '4,500', '4,500'],
        ['100자', '가'.repeat(100), '가'.repeat(100)],
        ['앞뒤 공백', '  협의  ', '협의'],
    ])('희망 연봉이 %s이면 적힌 글 그대로 저장한다', (_name, desired_salary, saved) => {
        const response = create({ ...FULL_VALUES, desired_salary })

        expect(response.status).toBe(200)
        expect(response.data).toHaveProperty('desired_salary', saved)
        expect(rows().applicants[0].희망_연봉).toBe(saved)
        expect(board().applicants[0].desired_salary).toBe(saved)
    })

    it.each([
        ['0', '0'],
        ['100001', '100001'],
        ['45.5', '45.5'],
        ['점으로 끝나는 숫자', '4500.'],
        ['101자', '비'.repeat(101)],
        ['두 줄', '비밀연봉\n협의'],
        ['= 시작', ' =비밀연봉'],
    ])('희망 연봉이 %s이면 400이고, 시트가 그대로이며 에러와 로그에 값이 없다', (_name, desired_salary) => {
        takeLogs(container.cradle)
        const spies = (['debug', 'info', 'warn', 'error'] as const).map((level) => vi.spyOn(container.cradle.logger, level))

        const response = create({ ...FULL_VALUES, desired_salary })

        expect(response.status).toBe(400)
        expect(rows()).toEqual({ applicants: [], histories: [] })
        const output = JSON.stringify([response, spies.map((spy) => spy.mock.calls)])
        // 에러 메시지의 한도(100,000)와 겹치는 짧은 숫자는 비교하지 않는다
        if (desired_salary.length > 6) {
            expect(output).not.toContain(JSON.stringify(desired_salary.trim()).slice(1, -1))
        }
        expect(output).not.toContain('비밀연봉')
        vi.restoreAllMocks()
    })

    it('글로 적은 희망 연봉은 관리자와 초대받은 C레벨에게만 보낸다', () => {
        const salary = '비밀연봉 협의'
        expect(create({ ...FULL_VALUES, desired_salary: salary }).status).toBe(200)

        for (const token of [adminToken, login(2, ['P-1']).token]) {
            expect(board(token).applicants[0].desired_salary).toBe(salary)
        }
        const general = board(login(3, ['P-1']).token)
        expect(general.applicants[0]).not.toHaveProperty('desired_salary')
        expect(JSON.stringify(general)).not.toContain(salary)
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

    it.each<[string, string[], string, string[]]>([
        ['공백, 빈 값, 겹친 값', ['포토샵', ' 일본어 ', '', '포토샵'], '포토샵, 일본어', ['포토샵', '일본어']],
        ['대소문자만 다른 값', ['Figma', 'figma'], 'Figma', ['Figma']],
        ['한글 자모만 다른 값', ['포토샵', '포토샵'.normalize('NFD')], '포토샵', ['포토샵']],
        ['빈 배열', [], '', []],
    ])('스킬이 %s이면 정리해서 태그에 적는다', (_name, skills, cell, saved) => {
        const response = create({ ...FULL_VALUES, skills })

        expect(response.status).toBe(200)
        expect(response.data).toHaveProperty('skills', saved)
        expect(rows().applicants[0].태그).toBe(cell)
        expect(board().applicants[0].skills).toEqual(saved)
    })

    const numberedSkills = (count: number) => Array.from({ length: count }, (_, index) => `스킬${index + 1}`)

    it.each<[string, string[]]>([
        ['50자', ['가'.repeat(50)]],
        ['30개', numberedSkills(30)],
        ['겹친 값을 빼면 30개', [...numberedSkills(30), '스킬1', '']],
    ])('스킬이 %s이면 저장한다', (_name, skills) => {
        expect(create({ ...FULL_VALUES, skills }).status).toBe(200)
    })

    it.each<[string, unknown, string]>([
        ['없음', undefined, 'skills이(가) 올바르지 않습니다'],
        ['문자열', '비밀스킬', 'skills이(가) 올바르지 않습니다'],
        ['문자열이 아닌 값이 있는 배열', ['비밀스킬', 1], 'skills이(가) 올바르지 않습니다'],
        ['쉼표', ['비밀스킬, 일본어'], '스킬 이름에는 쉼표와 줄바꿈을 넣을 수 없습니다'],
        ['줄바꿈', ['비밀스킬\n일본어'], '스킬 이름에는 쉼표와 줄바꿈을 넣을 수 없습니다'],
        ['51자', ['비'.repeat(51)], '스킬은(는) 50자까지 적을 수 있습니다'],
        ['31개', numberedSkills(31), '스킬은 30개까지 적을 수 있습니다'],
        ['= 시작', ['일본어', ' =비밀스킬'], "'='로 시작하는 값은 적을 수 없습니다"],
    ])('skills가 %s이면 400이고 시트가 그대로이며 메시지에 값이 없다', (_name, skills, message) => {
        expect(create({ ...FULL_VALUES, skills })).toEqual({ status: 400, data: { code: 'INVALID', message } })
        expect(rows()).toEqual({ applicants: [], histories: [] })
    })

    const register = (skills: string[]) => create({ ...FULL_VALUES, skills }).data as ApplicantResponse

    const edit = (updatedAt: string | undefined, values: Record<string, unknown>) => serverApi({
        method: 'PUT', url: '/admin/applicants', token: adminToken, data: { applicant_id: 1, updated_at: updatedAt, ...values },
    })

    /** 수정시각이 바뀌는지 보려고 하루 전으로 돌려 둔다. */
    function backdate(): string {
        const updatedAt = '2026-12-21T09:00:00+09:00'
        container.cradle.applicantSheet.updateRow(2, { 수정시각: updatedAt })
        return updatedAt
    }

    it('수정에서 skills를 보내지 않으면 태그가 그대로다', () => {
        const created = register(['포토샵', '일본어'])

        const response = edit(created.updated_at, { name: '새이름' })

        expect(response.data).toHaveProperty('skills', ['포토샵', '일본어'])
        expect(rows().applicants[0]).toMatchObject({ 이름: '새이름', 태그: '포토샵, 일본어' })
    })

    it.each<[string, string[], string, string[]]>([
        ['바꾸면', [' Figma ', 'figma', '', '영어'], 'Figma, 영어', ['Figma', '영어']],
        ['순서만 바꾸면', ['일본어', '포토샵'], '일본어, 포토샵', ['일본어', '포토샵']],
        ['[]이면', [], '', []],
    ])('수정에서 스킬을 %s 태그와 수정시각만 바뀌고, 로그에는 항목 이름만 남는다', (_name, skills, cell, saved) => {
        register(['포토샵', '일본어'])
        const updatedAt = backdate()
        const before = rows().applicants[0]
        const info = vi.spyOn(container.cradle.logger, 'info')

        const response = edit(updatedAt, { skills })

        expect(response.data).toHaveProperty('skills', saved)
        const after = rows().applicants[0]
        expect(after).toEqual({ ...before, 태그: cell, 수정시각: after.수정시각 })
        expect(after.수정시각).not.toBe(updatedAt)
        expect(info.mock.calls).toEqual([['지원자 수정: 지원자 1번, 스킬']])
        vi.restoreAllMocks()
    })

    it('수정에서 정리한 스킬이 지금과 같으면 아무것도 바꾸지 않는다', () => {
        register(['포토샵', '일본어'])
        const updatedAt = backdate()
        const before = rows()

        expect(edit(updatedAt, { skills: [' 포토샵', '', '일본어', '포토샵'] }).status).toBe(200)
        expect(rows()).toEqual(before)
    })

    it.each<[string, unknown, string]>([
        ['null', null, 'skills이(가) 올바르지 않습니다'],
        ['문자열', '비밀스킬', 'skills이(가) 올바르지 않습니다'],
        ['문자열이 아닌 값이 있는 배열', [1], 'skills이(가) 올바르지 않습니다'],
        ['쉼표', ['포토샵, 일본어'], '스킬 이름에는 쉼표와 줄바꿈을 넣을 수 없습니다'],
        ['줄바꿈', ['비밀스킬\n일본어'], '스킬 이름에는 쉼표와 줄바꿈을 넣을 수 없습니다'],
        ['51자', ['비'.repeat(51)], '스킬은(는) 50자까지 적을 수 있습니다'],
        ['31개', numberedSkills(31), '스킬은 30개까지 적을 수 있습니다'],
        ['= 시작', ['=비밀스킬'], "'='로 시작하는 값은 적을 수 없습니다"],
    ])('수정에서 skills가 %s이면 400이고 시트가 그대로다', (_name, skills, message) => {
        const created = register(['포토샵', '일본어'])
        const before = rows()

        expect(edit(created.updated_at, { skills })).toEqual({ status: 400, data: { code: 'INVALID', message } })
        expect(rows()).toEqual(before)
    })

    it('시트에 규칙에 어긋난 스킬이 있어도, 스킬을 바꾸지 않으면 다른 값을 고칠 수 있다', () => {
        const created = register([])
        const long = '가'.repeat(51)
        container.cradle.applicantSheet.updateRow(2, { 태그: long })

        expect(edit(created.updated_at, { name: '새이름', skills: [long] }).status).toBe(200)
        expect(rows().applicants[0]).toMatchObject({ 이름: '새이름', 태그: long })
    })

    it('시트에 규칙에 어긋난 스킬이 있어도, skills를 보내지 않으면 다른 값을 고칠 수 있고 로그에 스킬 값이 없다', () => {
        const created = register([])
        const long = '비밀스킬'.repeat(13)
        container.cradle.applicantSheet.updateRow(2, { 태그: long })
        const spies = (['debug', 'info', 'warn', 'error'] as const).map((level) => vi.spyOn(container.cradle.logger, level))

        expect(edit(created.updated_at, { name: '새이름' }).status).toBe(200)
        expect(rows().applicants[0]).toMatchObject({ 이름: '새이름', 태그: long })
        expect(JSON.stringify(spies.map((spy) => spy.mock.calls))).not.toContain('비밀스킬')
        vi.restoreAllMocks()
    })

    it('연락처가 빈 지원자는 스킬만 고쳐도 400이다', () => {
        const created = register([])
        container.cradle.applicantSheet.updateRow(2, { 전화번호: '' })
        const before = rows()

        expect(edit(created.updated_at, { skills: ['포토샵'] }).status).toBe(400)
        expect(rows()).toEqual(before)
    })

    it('등록한 스킬은 재추천으로 추가한 카드에도 복사되고, 로그에는 스킬 값이 없다', () => {
        insertPosting(container.cradle, { posting_id: 'P-3', title: '새 공고', status: '진행' })
        takeLogs(container.cradle)
        const spies = (['debug', 'info', 'warn', 'error'] as const).map((level) => vi.spyOn(container.cradle.logger, level))
        const created = create({ ...FULL_VALUES, skills: ['비밀스킬'] }).data as ApplicantResponse
        serverApi({
            method: 'PUT', url: '/admin/applicants/stage', token: adminToken,
            data: { applicant_id: 1, updated_at: created.updated_at, stage: 'REJECTED' },
        })

        const response = serverApi({
            method: 'POST', url: '/admin/applicants/recommend', token: adminToken, data: { applicant_id: 1, posting_id: 'P-3' },
        })

        expect(response.status).toBe(200)
        expect(rows().applicants.map((row) => row.태그)).toEqual(['비밀스킬', '비밀스킬'])
        expect(JSON.stringify(spies.map((spy) => spy.mock.calls))).not.toContain('비밀스킬')
        vi.restoreAllMocks()
    })

    it.each([
        ['C레벨', 2],
        ['없앤 권한 4', 4],
        ['일반', 3],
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
        beforeNextLock(lock, () => accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '3' }))

        expect(create(FULL_VALUES)).toEqual(FORBIDDEN)
        expect(rows()).toEqual({ applicants: [], histories: [] })
    })

    it('로그에는 지원자 번호만 남긴다', () => {
        takeLogs(container.cradle)
        const info = vi.spyOn(container.cradle.logger, 'info')
        const debug = vi.spyOn(container.cradle.logger, 'debug')

        create(FULL_VALUES)
        create({ ...FULL_VALUES, desired_salary: '비밀연봉' })

        expect(info.mock.calls).toEqual([['지원자 등록: 지원자 1번'], ['지원자 등록: 지원자 2번']])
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

describe('PUT /admin/applicants/stage', () => {
    let adminId: number
    let adminToken: string

    beforeEach(() => {
        const { cradle } = registerFakes(container)
        insertPosting(cradle, { posting_id: 'P-1', status: '진행' })
        insertPosting(cradle, { posting_id: 'P-2', status: '마감' })
        insertPosting(cradle, { posting_id: 'P-9', deleted_at: '2026-12-20T00:00:00+09:00' })
        ;({ account_id: adminId, token: adminToken } = login(1))
        // 1번의 삭제된 행이 위에 있다
        insert('1', { name: '삭제된행', deleted_at: '2026-12-19T00:00:00+09:00' })
        insert('1', { name: '비밀이름', memo: '비밀메모', applied_on: '어제', resume_link: 'javascript:alert(1)' })
        insert('2', { posting_id: 'P-2' })
        insert('3', { posting_id: 'P-9' })
        insert('4', { stage: '모름' })
        insert('5', { deleted_at: '2026-12-19T00:00:00+09:00' })
    })

    function insert(applicant_id: string, values: Parameters<typeof insertApplicant>[1] = {}): void {
        insertApplicant(container.cradle, {
            applicant_id,
            posting_id: 'P-1',
            stage: '서류접수',
            stage_changed_at: '2026-12-01T10:00:00+09:00',
            updated_at: '2026-12-01T10:00:00+09:00',
            ...values,
        })
    }

    function login(roleId: number): { account_id: number, token: string } {
        const { accountService, sessionService } = container.cradle
        const employeeId = insertEmployee(container.cradle)
        insertInvitation(container.cradle, 'P-1', employeeId)
        const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
        return { account_id, token: sessionService.create(account_id).accessToken }
    }

    const BODY = { applicant_id: 1, updated_at: '2026-12-01T10:00:00+09:00', stage: 'INTERVIEW_REQUEST' }

    const move = (values: Record<string, unknown> = {}, token: string | undefined = adminToken) =>
        serverApi({ method: 'PUT', url: '/admin/applicants/stage', token, data: { ...BODY, ...values } })

    const sheets = () => ({
        applicants: container.cradle.applicantSheet.read().rows.map(({ record }) => record),
        histories: container.cradle.stageHistorySheet.read().rows.map(({ record }) => record),
    })

    it('유효한 행의 바뀐 열만 쓰고 이력을 한 행 남기며, 관리자 보드의 지원자를 돌려준다', () => {
        const before = sheets().applicants
        const updateRow = vi.spyOn(container.cradle.applicantSheet, 'updateRow')

        const response = move()

        expect(response.status).toBe(200)
        const { applicants, histories } = sheets()
        const at = applicants[1].수정시각
        expect(updateRow.mock.calls).toEqual([[3, { 현재_단계: '면접요청', 단계_변경시각: at, 면접_차수: '1', 수정시각: at }]])
        expect(applicants).toEqual(before.map((row, index) =>
            index === 1 ? { ...row, 현재_단계: '면접요청', 단계_변경시각: at, 면접_차수: '1', 수정시각: at } : row))
        expect(histories).toEqual([
            { 이력_id: '1', 지원자_id: '1', 단계: '면접요청', 면접_차수: '1', 등록시각: at, 수정시각: at, 삭제시각: '' },
        ])
        const board = serverApi({ method: 'GET', url: '/postings/board', token: adminToken, params: { posting_id: 'P-1' } })
        expect(response.data).toEqual((board.data as BoardResponse).applicants.find((item) => item.applicant_id === 1))
        expect(response.data).toMatchObject({ stage: 'INTERVIEW_REQUEST', days_in_stage: 0, updated_at: at })
    })

    it('불합격과 입사 프로세스는 두 탭에 새 값으로 저장한다', () => {
        move({ stage: 'REJECTED' })
        expect(sheets().applicants[1].현재_단계).toBe('불합격')

        move({ stage: 'ONBOARDING', updated_at: sheets().applicants[1].수정시각 })
        expect(sheets().applicants[1].현재_단계).toBe('입사프로세스')
        expect(sheets().histories.map((history) => history.단계)).toEqual(['불합격', '입사프로세스'])
    })

    it.each(['EVALUATION', 'OFFER', 'HIRED', 'ON_HOLD'])('없앤 코드 %s는 400이고 두 탭 모두 그대로다', (stage) => {
        const before = sheets()

        expect(move({ stage })).toMatchObject({ status: 400 })
        expect(sheets()).toEqual(before)
    })

    it('같은 단계면 아무것도 쓰지 않고 로그 없이 지금 지원자를 돌려준다', () => {
        const before = sheets()
        const info = vi.spyOn(container.cradle.logger, 'info')

        const response = move({ stage: 'DOCUMENT' })

        expect(response).toMatchObject({ status: 200, data: { stage: 'DOCUMENT', updated_at: BODY.updated_at } })
        expect(sheets()).toEqual(before)
        expect(info).not.toHaveBeenCalled()
        vi.restoreAllMocks()
    })

    it('마감 공고의 지원자와 단계를 알 수 없는 지원자도 옮긴다', () => {
        expect(move({ applicant_id: 2 }).status).toBe(200)
        const info = vi.spyOn(container.cradle.logger, 'info')

        expect(move({ applicant_id: 4, stage: 'DOCUMENT' }).status).toBe(200)

        expect(info.mock.calls).toEqual([['단계 이동: 지원자 4번, 알 수 없음 → 서류접수']])
        vi.restoreAllMocks()
    })

    it('로그에는 번호와 단계 이름만 남긴다', () => {
        const info = vi.spyOn(container.cradle.logger, 'info')

        move()

        expect(info.mock.calls).toEqual([['단계 이동: 지원자 1번, 서류접수 → 면접요청']])
        vi.restoreAllMocks()
    })

    it('updated_at이 시트와 다르면 400이고 바뀌지 않는다. 같은 단계여도 같다', () => {
        move()
        const before = sheets()

        for (const stage of ['INTERVIEW_DONE', 'INTERVIEW_REQUEST']) {
            expect(move({ stage })).toEqual({
                status: 400,
                data: { code: 'INVALID', message: '다른 사람이 먼저 바꿨습니다. 새로고침해 주세요' },
            })
        }
        expect(sheets()).toEqual(before)
    })

    it('잠금을 기다리는 동안 다른 사람이 옮기면 400이다', () => {
        beforeNextLock(container.cradle.lock, () => { move({ stage: 'ONBOARDING' }) })

        expect(move().status).toBe(400)
        expect(sheets().applicants[1].현재_단계).toBe('입사프로세스')
        expect(sheets().histories).toHaveLength(1)
    })

    it.each<[string, Record<string, unknown>]>([
        ['없는 지원자', { applicant_id: 99 }],
        ['삭제된 지원자', { applicant_id: 5 }],
        ['삭제된 공고', { applicant_id: 3 }],
        ['번호가 문자열', { applicant_id: '1' }],
        ['번호 0', { applicant_id: 0 }],
        ['updated_at 없음', { updated_at: undefined }],
        ['모르는 단계', { stage: '면접요청' }],
        ['단계 없음', { stage: undefined }],
    ])('%s이면 400이고 시트가 그대로다', (_name, values) => {
        const before = sheets()

        expect(move(values).status).toBe(400)
        expect(sheets()).toEqual(before)
    })

    it.each(['applicantSheet', 'stageHistorySheet'] as const)('%s에 번호 칸이 잘못된 행이 있으면 400이고 바뀌지 않는다', (name) => {
        container.cradle[name].append({ 지원자_id: '하나', 이력_id: '하나' })
        const before = sheets()

        expect(move().status).toBe(400)
        expect(sheets()).toEqual(before)
    })

    it('지원자를 고치지 못하면 500이고 이력에 삭제시각이 적히며 보드가 바뀌지 않는다', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        vi.spyOn(container.cradle.applicantSheet, 'updateRow').mockImplementation(() => { throw new Error('실패') })
        const before = sheets().applicants

        expect(move().status).toBe(500)

        expect(sheets().applicants).toEqual(before)
        expect(sheets().histories[0].삭제시각).not.toBe('')
        vi.restoreAllMocks()
    })

    it('잠금을 기다리는 동안 권한을 잃은 관리자는 403이고 시트가 그대로다', () => {
        const { accountSheet, lock } = container.cradle
        const before = sheets()
        beforeNextLock(lock, () => accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '3' }))

        expect(move()).toEqual(FORBIDDEN)
        expect(sheets()).toEqual(before)
    })

    it.each([2, 3, 4])('권한 %i은 403이고 시트가 그대로다', (roleId) => {
        const { token } = login(roleId)
        const before = sheets()

        expect(move({}, token).status).toBe(403)
        expect(sheets()).toEqual(before)
    })

    it('로그인하지 않으면 401이고, 잠금을 기다리는 동안 차단된 관리자는 403이다', () => {
        const before = sheets()

        expect(serverApi({ method: 'PUT', url: '/admin/applicants/stage', data: BODY }).status).toBe(401)
        beforeNextLock(container.cradle.lock, () => writeStatus(container.cradle, adminId, '차단'))
        expect(move()).toEqual(FORBIDDEN)
        expect(sheets()).toEqual(before)
    })
})

describe('PUT /admin/applicants, PUT /admin/applicants/memo', () => {
    let adminId: number
    let adminToken: string

    const AT = '2026-12-01T10:00:00+09:00'
    const CHANGED = { status: 400, data: { code: 'INVALID', message: '다른 사람이 먼저 바꿨습니다. 새로고침해 주세요' } }

    beforeEach(() => {
        const { cradle } = registerFakes(container)
        insertPosting(cradle, { posting_id: 'P-1', status: '진행' })
        insertPosting(cradle, { posting_id: 'P-2', status: '마감' })
        insertPosting(cradle, { posting_id: 'P-9', deleted_at: '2026-12-20T00:00:00+09:00' })
        ;({ account_id: adminId, token: adminToken } = login(1))
        // 1번의 삭제된 행이 위에 있다
        insert('1', { name: '삭제된행', deleted_at: '2026-12-19T00:00:00+09:00' })
        // 링크, 지원일, 연봉이 규칙에 맞지 않는 지원자
        insert('1', { name: '비밀이름', applied_on: '어제', resume_link: 'javascript:alert(1)', desired_salary: '협의' })
        insert('2', { posting_id: 'P-2' })
        insert('3', { posting_id: 'P-9' })
        insert('4', { stage: '모름' })
        insert('5', { deleted_at: '2026-12-19T00:00:00+09:00' })
    })

    function insert(applicant_id: string, values: Parameters<typeof insertApplicant>[1] = {}): void {
        insertApplicant(container.cradle, {
            applicant_id,
            posting_id: 'P-1',
            name: '지원자',
            applied_on: '2026-12-01',
            email: 'old@example.com',
            phone: '010-1111-2222',
            stage: '서류접수',
            stage_changed_at: AT,
            updated_at: AT,
            ...values,
        })
    }

    function login(roleId: number): { account_id: number, token: string } {
        const { accountService, sessionService } = container.cradle
        const employeeId = insertEmployee(container.cradle)
        insertInvitation(container.cradle, 'P-1', employeeId)
        const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
        return { account_id, token: sessionService.create(account_id).accessToken }
    }

    const put = (url: string, data: unknown, token: string | undefined = adminToken) =>
        serverApi({ method: 'PUT', url, token, data })

    const update = (values: Record<string, unknown> = {}, token: string | undefined = adminToken) =>
        put('/admin/applicants', { applicant_id: 1, updated_at: AT, ...values }, token)

    const saveMemo = (values: Record<string, unknown> = {}, token: string | undefined = adminToken) =>
        put('/admin/applicants/memo', { applicant_id: 1, updated_at: AT, memo: '비밀메모', ...values }, token)

    const applicants = () => container.cradle.applicantSheet.read().rows.map(({ record }) => record)

    const updatedAt = (response: { data?: unknown }) => (response.data as ApplicantResponse).updated_at!

    it('유효한 행의 바뀐 열과 수정시각만 쓰고, 관리자 보드의 지원자를 돌려준다', () => {
        const before = applicants()
        const updateRow = vi.spyOn(container.cradle.applicantSheet, 'updateRow')
        const info = vi.spyOn(container.cradle.logger, 'info')

        const response = update({ name: ' 새비밀이름 ', email: 'a@example.com', career_summary: '첫 줄\r\n둘째 줄', memo: '무시' })

        expect(response.status).toBe(200)
        const at = applicants()[1].수정시각
        const changes = { 이름: '새비밀이름', 이메일: 'a@example.com', 경력_요약: '첫 줄\n둘째 줄', 수정시각: at }
        expect(at).not.toBe(AT)
        expect(updateRow.mock.calls).toEqual([[3, changes]])
        expect(applicants()).toEqual(before.map((row, index) => (index === 1 ? { ...row, ...changes } : row)))
        expect(info.mock.calls).toEqual([['지원자 수정: 지원자 1번, 이름, 이메일, 경력_요약']])
        const board = serverApi({ method: 'GET', url: '/postings/board', token: adminToken, params: { posting_id: 'P-1' } })
        expect(response.data).toEqual((board.data as BoardResponse).applicants.find((item) => item.applicant_id === 1))
        expect(container.cradle.stageHistorySheet.read().rows).toEqual([])
        vi.restoreAllMocks()
    })

    it('메모를 고치면 메모, 메모_수정시각, 수정시각만 바뀌고, 빈 문자열이면 지운다', () => {
        const before = applicants()[1]
        const info = vi.spyOn(container.cradle.logger, 'info')

        const saved = saveMemo()
        const at = updatedAt(saved)
        expect(applicants()[1]).toEqual({ ...before, 메모: '비밀메모', 메모_수정시각: at, 수정시각: at })
        expect(saved.data).toHaveProperty('memo_updated_at', at)

        const cleared = saveMemo({ memo: '', updated_at: at })
        const clearedAt = updatedAt(cleared)
        expect(applicants()[1]).toEqual({ ...before, 메모_수정시각: clearedAt, 수정시각: clearedAt })
        expect(cleared.data).toHaveProperty('memo_updated_at', clearedAt)
        expect(info.mock.calls).toEqual([['지원자 수정: 지원자 1번, 메모'], ['지원자 수정: 지원자 1번, 메모']])
        vi.restoreAllMocks()
    })

    it('정보를 고치거나 옮긴 응답의 memo_updated_at은 시트의 메모_수정시각 그대로다', () => {
        const memoAt = '2026-11-30T09:00:00+09:00'
        container.cradle.applicantSheet.updateRow(3, { 메모_수정시각: memoAt })

        const updated = update({ name: '새이름' })
        const moved = put('/admin/applicants/stage', { applicant_id: 1, updated_at: updatedAt(updated), stage: 'ONBOARDING' })

        expect(updated.data).toHaveProperty('memo_updated_at', memoAt)
        expect(moved.data).toHaveProperty('memo_updated_at', memoAt)
        expect(applicants()[1].메모_수정시각).toBe(memoAt)
    })

    it('빈 문자열이면 값을 지우고, 연봉을 바꾸면 그 항목만 로그에 적는다', () => {
        const info = vi.spyOn(container.cradle.logger, 'info')

        expect(update({ resume_link: '', desired_salary: '4500' }).status).toBe(200)

        expect(applicants()[1]).toMatchObject({ 이력서_링크: '', 희망_연봉: '4500', 지원일: '어제' })
        expect(info.mock.calls).toEqual([['지원자 수정: 지원자 1번, 이력서_링크, 희망_연봉']])
        vi.restoreAllMocks()
    })

    it.each([
        ['4500'],
        ['회사 내규에 따름'],
        ['4,500 ~ 5,000만원'],
        ['가'.repeat(100)],
    ])('희망 연봉을 "%s"(으)로 고치면 그대로 저장하고 로그에 값을 남기지 않는다', (desired_salary) => {
        const info = vi.spyOn(container.cradle.logger, 'info')

        const response = update({ desired_salary })

        expect(response.status).toBe(200)
        expect(response.data).toHaveProperty('desired_salary', desired_salary)
        expect(applicants()[1].희망_연봉).toBe(desired_salary)
        expect(info.mock.calls).toEqual([['지원자 수정: 지원자 1번, 희망_연봉']])
        vi.restoreAllMocks()
    })

    it.each([
        ['0', '0'],
        ['100001', '100001'],
        ['45.5', '45.5'],
        ['101자', '비'.repeat(101)],
        ['두 줄', '비밀연봉\n협의'],
        ['= 시작', '=비밀연봉'],
    ])('희망 연봉을 %s(으)로 고치면 400이고, 시트가 그대로이며 에러와 로그에 값이 없다', (_name, desired_salary) => {
        const before = applicants()
        takeLogs(container.cradle)
        const spies = (['debug', 'info', 'warn', 'error'] as const).map((level) => vi.spyOn(container.cradle.logger, level))

        const response = update({ desired_salary })

        expect(response.status).toBe(400)
        expect(applicants()).toEqual(before)
        const output = JSON.stringify([response, spies.map((spy) => spy.mock.calls)])
        expect(output).not.toContain('비밀연봉')
        expect(output).not.toContain('비'.repeat(101))
        vi.restoreAllMocks()
    })

    it.each<[string, () => ReturnType<typeof update>]>([
        ['보낸 항목 없음', () => update()],
        ['앞뒤 공백만 다름', () => update({ name: '  비밀이름 ', email: ' old@example.com ' })],
        ['규칙에 맞지 않는 시트 값 그대로', () => update({ applied_on: '어제', resume_link: 'javascript:alert(1)', desired_salary: '협의' })],
        ['같은 메모', () => saveMemo({ memo: '  ' })],
    ])('%s이면 쓰지 않고 로그 없이 지금 지원자를 돌려준다', (_name, request) => {
        const before = applicants()
        const updateRow = vi.spyOn(container.cradle.applicantSheet, 'updateRow')
        const info = vi.spyOn(container.cradle.logger, 'info')

        const response = request()

        expect(response).toMatchObject({ status: 200, data: { applicant_id: 1, updated_at: AT } })
        expect(applicants()).toEqual(before)
        expect(updateRow).not.toHaveBeenCalled()
        expect(info).not.toHaveBeenCalled()
        vi.restoreAllMocks()
    })

    it.each<[string, Record<string, unknown>]>([
        ['이름 지우기', { name: ' ' }],
        ['이름 51자', { name: '가'.repeat(51) }],
        ['지원일 지우기', { applied_on: '' }],
        ['미래 지원일', { applied_on: '2026-12-23' }],
        ['이메일 형식', { email: 'a@example' }],
        ['http 링크', { portfolio_link: 'http://example.com' }],
        ['연봉 0', { desired_salary: '0' }],
        ['= 경력', { career_summary: '=A1' }],
        ['맞는 값과 틀린 값', { name: '새이름', desired_salary: '45.5' }],
        ['문자열 아님', { name: 1 }],
        ['null', { email: null }],
        ['updated_at 없음', { updated_at: undefined, name: '새이름' }],
        ['번호가 문자열', { applicant_id: '1', name: '새이름' }],
        ['없는 지원자', { applicant_id: 99, name: '새이름' }],
        ['삭제된 지원자', { applicant_id: 5, name: '새이름' }],
        ['삭제된 공고', { applicant_id: 3, name: '새이름' }],
        ['단계를 알 수 없음', { applicant_id: 4, name: '새이름' }],
    ])('정보 수정에서 %s이면 400이고 시트가 그대로다', (_name, values) => {
        const before = applicants()

        expect(update(values).status).toBe(400)
        expect(applicants()).toEqual(before)
    })

    it.each<[string, Record<string, unknown>]>([
        ['201자', { memo: '가'.repeat(201) }],
        ['두 줄', { memo: '첫 줄\n둘째 줄' }],
        ['= 시작', { memo: '=A1' }],
        ['메모 없음', { memo: undefined }],
        ['updated_at 없음', { updated_at: undefined }],
        ['단계를 알 수 없음', { applicant_id: 4 }],
        ['삭제된 지원자', { applicant_id: 5 }],
    ])('메모가 %s이면 400이고 시트가 그대로다', (_name, values) => {
        const before = applicants()

        expect(saveMemo(values).status).toBe(400)
        expect(applicants()).toEqual(before)
    })

    it('updated_at이 시트와 다르면 400이고, 받은 updated_at으로는 이어서 저장할 수 있다', () => {
        const first = updatedAt(saveMemo())
        const before = applicants()
        expect(update({ name: '새이름' })).toEqual(CHANGED)
        expect(saveMemo({ memo: '다른메모' })).toEqual(CHANGED)
        expect(applicants()).toEqual(before)

        const second = update({ name: '새이름', updated_at: first })
        expect(second.status).toBe(200)
        expect(saveMemo({ memo: '다른메모', updated_at: updatedAt(second) }).status).toBe(200)
    })

    it('시트에 직접 적어 수정시각이 빈 지원자는 빈 문자열로 고친다', () => {
        insert('6', { updated_at: '' })

        expect(update({ applicant_id: 6, updated_at: '', name: '새이름' }).status).toBe(200)
    })

    it('마감 공고의 지원자도 고치고, 번호 칸이 잘못된 행이 있어도 막지 않는다', () => {
        container.cradle.applicantSheet.append({ 지원자_id: '하나' })

        expect(update({ applicant_id: 2, name: '새이름' }).status).toBe(200)
        expect(saveMemo().status).toBe(200)
    })

    it('잠금을 기다리는 동안 다른 사람이 고치면 400이다', () => {
        beforeNextLock(container.cradle.lock, () => { saveMemo() })

        expect(update({ name: '새이름' })).toEqual(CHANGED)
        expect(applicants()[1].이름).toBe('비밀이름')
    })

    it('마감 공고의 지원자도 메모를 저장한다', () => {
        expect(saveMemo({ applicant_id: 2 }).status).toBe(200)

        expect(applicants()[2]).toMatchObject({ 지원자_id: '2', 메모: '비밀메모' })
    })

    it.each<[string, () => ReturnType<typeof update>]>([
        ['정보 수정', () => update({ name: '새이름' })],
        ['메모', () => saveMemo()],
    ])('%s: 잠금을 기다리는 동안 권한을 잃은 관리자는 403이고 시트가 그대로다', (_name, request) => {
        const { accountSheet, lock } = container.cradle
        const before = applicants()
        beforeNextLock(lock, () => accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '3' }))

        expect(request()).toEqual(FORBIDDEN)
        expect(applicants()).toEqual(before)
    })

    it.each([2, 3])('권한 %i은 403이고 시트가 그대로다', (roleId) => {
        const { token } = login(roleId)
        const before = applicants()

        expect(update({ name: '새이름' }, token).status).toBe(403)
        expect(saveMemo({}, token).status).toBe(403)
        expect(applicants()).toEqual(before)
    })

    it('로그인하지 않으면 401이고, 잠금을 기다리는 동안 차단된 관리자는 403이다', () => {
        const before = applicants()

        for (const url of ['/admin/applicants', '/admin/applicants/memo']) {
            expect(serverApi({ method: 'PUT', url, data: { applicant_id: 1, updated_at: AT, memo: '메모' } }).status).toBe(401)
        }
        beforeNextLock(container.cradle.lock, () => writeStatus(container.cradle, adminId, '차단'))
        expect(saveMemo()).toEqual(FORBIDDEN)
        expect(applicants()).toEqual(before)
    })
})

describe('DELETE /admin/applicants', () => {
    let adminId: number
    let adminToken: string

    const AT = '2026-12-01T10:00:00+09:00'

    beforeEach(() => {
        const { cradle } = registerFakes(container)
        insertPosting(cradle, { posting_id: 'P-1', status: '진행' })
        insertPosting(cradle, { posting_id: 'P-2', status: '마감' })
        insertPosting(cradle, { posting_id: 'P-9', deleted_at: '2026-12-20T00:00:00+09:00' })
        ;({ account_id: adminId, token: adminToken } = login(1))
        // 1번의 삭제된 행이 위에 있다
        insert('1', { deleted_at: '2026-12-19T00:00:00+09:00' })
        insert('1', { name: '비밀이름' })
        insert('2', { posting_id: 'P-2' })
        insert('3', { posting_id: 'P-9' })
        insert('4', { stage: '모름' })
        cradle.stageHistorySheet.append({ 이력_id: '1', 지원자_id: '1', 단계: '서류접수', 면접_차수: '', 등록시각: AT, 수정시각: AT, 삭제시각: '' })
    })

    function insert(applicant_id: string, values: Parameters<typeof insertApplicant>[1] = {}): void {
        insertApplicant(container.cradle, {
            applicant_id,
            posting_id: 'P-1',
            stage: '서류접수',
            stage_changed_at: AT,
            updated_at: AT,
            ...values,
        })
    }

    function login(roleId: number): { account_id: number, token: string } {
        const { accountService, sessionService } = container.cradle
        const employeeId = insertEmployee(container.cradle)
        insertInvitation(container.cradle, 'P-1', employeeId)
        const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
        return { account_id, token: sessionService.create(account_id).accessToken }
    }

    const remove = (params: Record<string, string> = {}, token: string | undefined = adminToken) =>
        serverApi({ method: 'DELETE', url: '/admin/applicants', token, params: { applicant_id: '1', updated_at: AT, ...params } })

    const sheets = () => ({
        applicants: container.cradle.applicantSheet.read().rows.map(({ record }) => record),
        histories: container.cradle.stageHistorySheet.read().rows.map(({ record }) => record),
    })

    function view() {
        const board = serverApi({ method: 'GET', url: '/postings/board', token: adminToken, params: { posting_id: 'P-1' } })
        const list = serverApi({ method: 'GET', url: '/postings', token: adminToken })
        return {
            ids: (board.data as BoardResponse).applicants.map((item) => item.applicant_id),
            documentCount: (list.data as PostingListResponse).postings.find((item) => item.posting_id === 'P-1')!.stage_counts!.DOCUMENT,
        }
    }

    it('유효한 행에 삭제시각만 적고 단계_이력은 그대로이며, 보드와 인원 수에서 빠진다', () => {
        const before = sheets()
        expect(view()).toEqual({ ids: [1], documentCount: 1 })
        const updateRow = vi.spyOn(container.cradle.applicantSheet, 'updateRow')
        const info = vi.spyOn(container.cradle.logger, 'info')

        expect(remove()).toEqual({ status: 200, data: null })

        const after = sheets()
        const at = after.applicants[1].삭제시각
        expect(at).not.toBe('')
        expect(updateRow.mock.calls).toEqual([[3, { 삭제시각: at }]])
        expect(after.applicants).toEqual(before.applicants.map((row, index) => (index === 1 ? { ...row, 삭제시각: at } : row)))
        expect(after.histories).toEqual(before.histories)
        expect(info.mock.calls).toEqual([['지원자 삭제: 지원자 1번']])
        expect(view()).toEqual({ ids: [], documentCount: 0 })
        vi.restoreAllMocks()
    })

    it('다시 삭제하면 400이고 시트가 그대로다', () => {
        remove()
        const before = sheets()

        expect(remove()).toEqual({ status: 400, data: { code: 'INVALID', message: '지원자가 없습니다' } })
        expect(sheets()).toEqual(before)
    })

    it('마감 공고, 단계를 알 수 없는 지원자, 빈 updated_at도 삭제하고, 번호 칸이 잘못된 행은 막지 않는다', () => {
        insert('6', { updated_at: '' })
        container.cradle.applicantSheet.append({ 지원자_id: '하나' })

        expect(remove({ applicant_id: '2' }).status).toBe(200)
        expect(remove({ applicant_id: '4' }).status).toBe(200)
        expect(remove({ applicant_id: '6', updated_at: '' }).status).toBe(200)
    })

    it.each<[string, Record<string, string>]>([
        ['먼저 바뀜', { updated_at: '2026-12-02T10:00:00+09:00' }],
        ['빈 updated_at이 시트와 다름', { updated_at: '' }],
        ['없는 지원자', { applicant_id: '99' }],
        ['삭제된 공고', { applicant_id: '3' }],
        ['번호 0', { applicant_id: '0' }],
        ['번호가 숫자가 아님', { applicant_id: '1.0' }],
    ])('%s이면 400이고 시트가 그대로다', (_name, params) => {
        const before = sheets()

        expect(remove(params).status).toBe(400)
        expect(sheets()).toEqual(before)
    })

    it.each(['applicant_id', 'updated_at'])('%s이 없으면 400이다', (missing) => {
        const params: Record<string, string> = { applicant_id: '1', updated_at: AT }
        delete params[missing]
        const before = sheets()

        expect(serverApi({ method: 'DELETE', url: '/admin/applicants', token: adminToken, params }).status).toBe(400)
        expect(sheets()).toEqual(before)
    })

    it('잠금을 기다리는 동안 권한을 잃은 관리자는 403이고 시트가 그대로다', () => {
        const { accountSheet, lock } = container.cradle
        const before = sheets()
        beforeNextLock(lock, () => accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '3' }))

        expect(remove()).toEqual(FORBIDDEN)
        expect(sheets()).toEqual(before)
    })

    it.each([2, 3])('권한 %i은 403이고 시트가 그대로다', (roleId) => {
        const { token } = login(roleId)
        const before = sheets()

        expect(remove({}, token).status).toBe(403)
        expect(sheets()).toEqual(before)
    })

    it('로그인하지 않으면 401이고, 잠금을 기다리는 동안 차단된 관리자는 403이다', () => {
        const before = sheets()

        expect(serverApi({ method: 'DELETE', url: '/admin/applicants', params: { applicant_id: '1', updated_at: AT } }).status).toBe(401)
        beforeNextLock(container.cradle.lock, () => writeStatus(container.cradle, adminId, '차단'))
        expect(remove()).toEqual(FORBIDDEN)
        expect(sheets()).toEqual(before)
    })
})
