import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest } from '../../../../src/api/types.ts'
import { container, type Cradle } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import { createAccount, registerFakes } from '../../../support/fakes.ts'

describe('logController', () => {
    let cradle: Cradle
    let token: string
    // 자동 삭제되지 않게 가까운 날짜를 쓴다(가짜 시계는 2026-12-22)
    const date = '2026-12-20'
    const counts = { DEBUG: 0, INFO: 2, WARN: 0, ERROR: 0 }
    const log = { time: '10:00:00', level: 'INFO', api: 'GET /me', message: '가' }

    beforeEach(() => {
        for (const method of ['warn', 'error'] as const) {
            vi.spyOn(console, method).mockImplementation(() => {})
        }
        cradle = registerFakes(container).cradle
        token = login(1)
        cradle.logSheet.append({ 날짜: date, 순번: '1', INFO: '2', 로그: JSON.stringify([{ ...log, 메모: '숨김' }, { ...log, message: '나' }]) })
    })
    afterEach(() => vi.restoreAllMocks())

    const login = (roleId: number) => cradle.sessionService.create(createAccount(cradle, `${roleId}@example.com`, roleId).account_id).accessToken
    const send = (method: ApiRequest['method'], url: string, params?: Record<string, string>) => serverApi({ method, url, params, token })

    it('날짜 목록과 그날의 로그를 최신순으로 돌려준다', () => {
        expect(send('GET', '/admin/logs/dates')).toEqual({ status: 200, data: [date] })
        expect(send('GET', '/admin/logs', { date })).toEqual({ status: 200, data: { logs: [{ ...log, message: '나' }, log], counts, next_before: null, has_unreadable: false } })
        expect(send('GET', '/admin/logs', { date: '2026-12-01' })).toEqual({ status: 200, data: { logs: [], counts: { ...counts, INFO: 0 }, next_before: null, has_unreadable: false } })
    })

    it('레벨과 순번으로 골라 보고, 값이 잘못되면 400이다', () => {
        expect(send('GET', '/admin/logs', { date, level: 'ERROR' }).data).toMatchObject({ logs: [], counts })
        expect(send('GET', '/admin/logs', { date, before: '1' }).data).toMatchObject({ logs: [], counts })
        const wrongs: Record<string, string>[] = [{ level: 'error' }, { level: '' }, { before: '0' }, { before: '1.5' }, { before: '' }, { before: 'a' }]
        for (const wrong of wrongs) {
            expect(send('GET', '/admin/logs', { date, ...wrong }).status).toBe(400)
        }
    })

    it('지우면 그 요청이 끝날 때 지운 기록이 저장된다', () => {
        expect(send('DELETE', '/admin/logs', { date })).toEqual({ status: 200, data: null })
        const [today, ...others] = send('GET', '/admin/logs/dates').data as string[]
        expect(others).toEqual([])
        expect(send('GET', '/admin/logs', { date: today }).data)
            .toMatchObject({ logs: [{ level: 'WARN', api: 'DELETE /admin/logs', message: `로그 삭제: ${date}` }] })
    })

    it('전체를 지우면 지운 기록만 남는다', () => {
        cradle.logSheet.append({ 날짜: '', 순번: '1', 로그: '메모' })
        expect(send('DELETE', '/admin/logs/all')).toEqual({ status: 200, data: null })
        expect(cradle.logSheet.read().rows).toHaveLength(1)
        const [today, ...others] = send('GET', '/admin/logs/dates').data as string[]
        expect(others).toEqual([])
        expect(send('GET', '/admin/logs', { date: today }).data)
            .toMatchObject({ logs: [{ level: 'WARN', api: 'DELETE /admin/logs/all', message: '전체 로그 삭제' }] })
    })

    it.each([undefined, '', '2026-12', '2026-02-30', '2026-13-01', ' 2026-12-20', '2026-12-20\n'])('날짜가 잘못되면(%j) 400이고 지우지 않는다', (value) => {
        const params = value === undefined ? undefined : { date: value }
        expect(send('GET', '/admin/logs', params).status).toBe(400)
        expect(send('DELETE', '/admin/logs', params).status).toBe(400)
        expect(cradle.logSheet.read().rows).toHaveLength(1)
    })

    it.each([['관리자가 아니면', () => login(3), 403], ['로그인하지 않으면', () => '', 401]])('%s 보거나 지울 수 없다', (_name, getToken, status) => {
        token = getToken()
        const before = cradle.logSheet.read().rows
        expect(send('GET', '/admin/logs/dates').status).toBe(status)
        expect(send('GET', '/admin/logs', { date }).status).toBe(status)
        expect(send('DELETE', '/admin/logs', { date }).status).toBe(status)
        expect(send('DELETE', '/admin/logs/all').status).toBe(status)
        // 403은 오늘 날짜에 WARN이 생기므로, 지우려던 날짜의 행이 그대로인지 본다
        expect(cradle.logSheet.read().rows.filter(({ record }) => record.날짜 === date)).toEqual(before)
    })

    it('로그를 저장하지 못해도 원래 응답을 돌려준다', () => {
        vi.spyOn(cradle.logSheet, 'append').mockImplementation(() => { throw new Error('탭 없음') })
        expect(send('DELETE', '/admin/logs', { date })).toEqual({ status: 200, data: null })
        expect(console.error).toHaveBeenCalledWith('시스템 로그 저장·정리 실패: Error: 탭 없음')
    })
})
