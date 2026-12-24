import { beforeEach, describe, expect, it, vi } from 'vitest'
import { runFilterChain } from '../../../src/api/filter/filterChain.ts'
import type { Handler } from '../../../src/api/types.ts'
import { container } from '../../../src/config/container.ts'
import { filterConfig } from '../../../src/config/filterConfig.ts'
import { serverApi } from '../../../src/main.ts'
import { insertEmployee, insertInvitation, insertPosting, registerFakes } from '../../support/fakes.ts'

/** 시트의 본문 칸에만 있는 값. */
const BODY = '<p>본문-첫째공고</p>'
const OTHER_BODY = '<p>본문-둘째공고</p>'

const FORBIDDEN = { status: 403, data: { code: 'FORBIDDEN', message: '공고를 볼 권한이 없습니다' } }
const NO_POSTING = { status: 400, data: { code: 'INVALID', message: '공고가 없습니다' } }

describe('GET /postings/body', () => {
    beforeEach(() => {
        const { cradle } = registerFakes(container)
        // 같은 공고_id의 삭제된 행이 위에 있다
        insertPosting(cradle, { posting_id: 'P-1', body_html: '<p>삭제된 행</p>', deleted_at: '2026-12-20T00:00:00+09:00' })
        insertPosting(cradle, { posting_id: 'P-1', body_html: BODY })
        insertPosting(cradle, { posting_id: 'P-1', body_html: '<p>겹친 행</p>' })
        insertPosting(cradle, { posting_id: 'P-2', body_html: OTHER_BODY })
        insertPosting(cradle, { posting_id: 'P-3' })
        insertPosting(cradle, { posting_id: 'P-9', body_html: BODY, deleted_at: '2026-12-20T00:00:00+09:00' })
    })

    /** 권한을 가진 사람을 만들고 로그인 토큰을 돌려준다. invitedTo의 공고에는 초대한다. */
    function login(roleId: number, invitedTo: string[] = []): string {
        const { accountService, sessionService } = container.cradle
        const employeeId = insertEmployee(container.cradle)
        invitedTo.forEach((postingId) => insertInvitation(container.cradle, postingId, employeeId))
        const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
        return sessionService.create(account_id).accessToken
    }

    const getBody = (token?: string, postingId?: string) =>
        serverApi({ method: 'GET', url: '/postings/body', token, params: postingId === undefined ? {} : { posting_id: postingId } })

    it.each([
        ['관리자', 1],
        ['C레벨', 2],
        ['일반', 4],
    ])('%s은 초대가 없어도 삭제되지 않은 공고의 본문을 읽는다', (_name, roleId) => {
        const token = login(roleId)

        expect(getBody(token, 'P-1')).toEqual({ status: 200, data: { body_html: BODY } })
        expect(getBody(token, 'P-2')).toEqual({ status: 200, data: { body_html: OTHER_BODY } })
    })

    it('본문이 비어 있으면 빈 문자열이다', () => {
        expect(getBody(login(1), 'P-3')).toEqual({ status: 200, data: { body_html: '' } })
    })

    it('면접관은 초대받은 공고의 본문만 읽고, 아니면 403이며 본문을 읽지 않는다', () => {
        const invited = login(3, ['P-1'])
        const notInvited = login(3)
        const readRows = vi.spyOn(container.cradle.postingSheet, 'readRows')

        expect(getBody(invited, 'P-2')).toEqual(FORBIDDEN)
        expect(getBody(notInvited, 'P-1')).toEqual(FORBIDDEN)
        expect(readRows).not.toHaveBeenCalled()
        expect(getBody(invited, 'P-1')).toEqual({ status: 200, data: { body_html: BODY } })
    })

    it('초대를 삭제하면 다음 요청부터 403이다', () => {
        const token = login(3, ['P-1'])
        const { invitationSheet } = container.cradle
        const { record } = invitationSheet.read().rows[0]
        invitationSheet.update('초대_id', { ...record, 삭제시각: '2026-12-21T00:00:00+09:00' })

        expect(getBody(token, 'P-1')).toEqual(FORBIDDEN)
    })

    it('posting_id가 없으면 400이다', () => {
        const token = login(1)

        expect(getBody(token)).toMatchObject({ status: 400 })
        expect(getBody(token, '')).toMatchObject({ status: 400 })
    })

    it.each(['P-없음', 'P-9'])('없거나 삭제된 공고(%s)는 400 "공고가 없습니다"다', (postingId) => {
        for (const token of [login(1), login(2), login(3, [postingId]), login(4)]) {
            expect(getBody(token, postingId)).toEqual(NO_POSTING)
        }
    })

    it('필요한 그 행만 읽고 시트 전체를 읽지 않는다', () => {
        const token = login(4)
        const { postingSheet } = container.cradle
        const read = vi.spyOn(postingSheet, 'read')
        const readColumns = vi.spyOn(postingSheet, 'readColumns')
        const readRows = vi.spyOn(postingSheet, 'readRows')

        getBody(token, 'P-1')

        expect(read).not.toHaveBeenCalled()
        expect(readColumns.mock.calls.flatMap(([columns]) => columns)).not.toContain('본문_html')
        // 삭제된 행(2행) 다음의 3행
        expect(readRows.mock.calls).toEqual([[[3]]])
    })

    it('행을 찾은 뒤 시트의 행이 밀리면 다른 공고의 본문을 주지 않는다', () => {
        const token = login(3, ['P-1'])
        const { postingSheet } = container.cradle
        const readRows = postingSheet.readRows
        vi.spyOn(postingSheet, 'readRows').mockImplementation(() => readRows([5]))

        expect(getBody(token, 'P-1')).toEqual(NO_POSTING)
    })

    it('GET /postings와 GET /postings/board는 본문을 읽지도 보내지도 않는다', () => {
        const token = login(1)
        const { postingSheet } = container.cradle
        const read = vi.spyOn(postingSheet, 'read')
        const readColumns = vi.spyOn(postingSheet, 'readColumns')
        const readRows = vi.spyOn(postingSheet, 'readRows')

        const list = serverApi({ method: 'GET', url: '/postings', token })
        const board = serverApi({ method: 'GET', url: '/postings/board', token, params: { posting_id: 'P-1' } })

        expect([list.status, board.status]).toEqual([200, 200])
        for (const secret of ['body_html', '본문-']) {
            expect(JSON.stringify([list, board]), secret).not.toContain(secret)
        }
        expect(read).not.toHaveBeenCalled()
        expect(readRows).not.toHaveBeenCalled()
        expect(readColumns.mock.calls.flatMap(([columns]) => columns)).not.toContain('본문_html')
    })

    it('로그에 본문을 남기지 않는다', () => {
        const tokens = [login(1), login(3)]
        const messages: string[] = []
        for (const method of ['debug', 'info', 'warn', 'warnOnce', 'error'] as const) {
            vi.spyOn(container.cradle.logger, method).mockImplementation((message: string) => { messages.push(message) })
        }

        const statuses = tokens.map((token) => getBody(token, 'P-1').status)

        expect(statuses).toEqual([200, 403])
        expect(messages.length).toBeGreaterThan(0)
        expect(messages.join('\n')).not.toContain('본문-')
        vi.restoreAllMocks()
    })

    it('로그인하지 않으면 401이고 controller를 실행하지 않는다', () => {
        const controller = vi.fn<Handler>()
        const config = { ...filterConfig, routes: { 'GET /postings/body': controller } }

        expect(runFilterChain({ method: 'GET', url: '/postings/body' }, config).status).toBe(401)
        expect(controller).not.toHaveBeenCalled()
        expect(getBody(undefined, 'P-1').status).toBe(401)
    })
})
