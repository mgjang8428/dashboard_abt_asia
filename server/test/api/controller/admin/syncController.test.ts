import { asValue } from 'awilix/browser'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest, ApiResponse } from '../../../../src/api/types.ts'
import { ConfigError, DomainError, LockTimeoutError } from '../../../../src/common/errors.ts'
import { GoogleSheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import type { SheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import type { SheetRecord } from '../../../../src/common/sheet/sheetFormat.ts'
import { container, type Cradle } from '../../../../src/config/container.ts'
import type { SyncLogResult, SyncRunResult } from '../../../../src/domain/sync/dto/syncDto.ts'
import { RAW_EMPLOYEE_HEADERS } from '../../../../src/domain/sync/repository/mapper/rawEmployeeMapper.ts'
import { SYNC_LOG_HEADERS } from '../../../../src/domain/sync/repository/mapper/syncLogMapper.ts'
import { serverApi } from '../../../../src/main.ts'
import { createAccount, registerFakes, savedLogs, type FakeLock, type FakeRawSheetClient } from '../../../support/fakes.ts'

/** 인사 명부의 한 행. */
function person(employeeNo: string, overrides: SheetRecord = {}): SheetRecord {
    return {
        사번: employeeNo, 법인명: '가짜법인', 성명: `직원${employeeNo}`, 영어닉네임: '', 팀: '팀', 파트: '', 직책: '', 직무: '',
        구분: '', 그룹입사일: '2020-01-02', 메일: `u${employeeNo}@example.com`, ...overrides,
    }
}

describe('syncController', () => {
    let cradle: Cradle
    let raw: FakeRawSheetClient
    let adminId: number
    let token: string

    beforeEach(() => {
        for (const method of ['log', 'info', 'warn', 'error'] as const) {
            vi.spyOn(console, method).mockImplementation(() => {})
        }
        cradle = registerFakes(container).cradle
        raw = cradle.rawSheetClient as FakeRawSheetClient
        adminId = createAccount(cradle, 'admin@example.com', 1).account_id
        token = cradle.sessionService.create(adminId).accessToken
        setRoster([person('1'), person('2')])
    })
    afterEach(() => vi.restoreAllMocks())

    function setRoster(people: SheetRecord[], retired: string[] = []): void {
        raw.tabs.set('RAW_EMPLOYEE_SHEET', { headers: [...RAW_EMPLOYEE_HEADERS], records: people })
        raw.tabs.set('RAW_RETIRED_EMPLOYEE_SHEET', { headers: ['사번'], records: retired.map((사번) => ({ 사번 })) })
    }

    const send = (method: ApiRequest['method'], url: string, extra: Partial<ApiRequest> = {}) => serverApi({ method, url, token, ...extra })
    const start = () => send('POST', '/admin/syncs', { data: { sync: 'employee' } })
    const runOf = (response: ApiResponse) => response.data as SyncRunResult
    const runs = () => send('GET', '/admin/syncs').data as SyncRunResult[]
    const logsOf = (runId: number) => send('GET', '/admin/syncs/logs', { params: { run_id: String(runId) } }).data as SyncLogResult[]
    const status = () => send('GET', '/admin/syncs/status')
    const rows = (sheet: 'employeeSheet' | 'accountSheet' | 'syncRunSheet' | 'syncLogSheet') => cradle[sheet].read().rows.map((row) => row.record)
    const data = () => [rows('employeeSheet'), rows('accountSheet')]
    const systemLogs = () => savedLogs(cradle).filter(([, message]) => message.startsWith('직원 동기화'))

    describe('실행', () => {
        it('끝난 실행을 돌려주고, 기록과 로그를 저장해 다시 볼 수 있다', () => {
            const response = start()

            expect(response).toEqual({
                status: 200,
                data: {
                    run_id: 1, sync: 'employee', result: 'SUCCESS', inserted: 2, updated: 0, deleted: 0, restored: 0, skipped: 0,
                    duplicated: 0, message: '', started_at: expect.stringContaining('+09:00'), finished_at: expect.stringContaining('+09:00'),
                },
            })
            expect(runs()).toEqual([response.data])
            expect(logsOf(1)).toEqual([
                { level: 'INFO', key: '1', message: '추가', created_at: expect.any(String) },
                { level: 'INFO', key: '2', message: '추가', created_at: expect.any(String) },
            ])
        })

        it('시스템 로그에는 결과와 건수 한 줄만 남고 사번, 성명, 메일이 없다', () => {
            start()

            expect(systemLogs()).toEqual([['INFO', '직원 동기화 성공: 추가 2, 수정 0, 삭제 0, 복구 0, 건너뜀 0, 중복 0']])
            expect(JSON.stringify(savedLogs(cradle))).not.toMatch(/직원[12]|u\d@|example\.com/)
        })

        it('최근 50건을 최신순으로 돌려주고, 로그는 그 실행의 것만 남긴 순서로 돌려준다', () => {
            for (let i = 0; i < 51; i += 1) {
                setRoster([person('1', { 팀: `팀${i}` })])
                start()
            }

            expect(runs().map((run) => run.run_id)).toEqual(Array.from({ length: 50 }, (_, index) => 51 - index))
            expect(logsOf(2).map((log) => log.message)).toEqual(['수정: 팀'])
            expect(logsOf(99)).toEqual([])
        })

        it('로그는 행 수와 상관없이 한 번에 저장한다', () => {
            const appendAll = vi.spyOn(cradle.syncLogSheet, 'appendAll')
            const append = vi.spyOn(cradle.syncLogSheet, 'append')
            setRoster(Array.from({ length: 30 }, (_, index) => person(String(index + 1))))

            start()

            expect(appendAll).toHaveBeenCalledOnce()
            expect(append).not.toHaveBeenCalled()
            expect(rows('syncLogSheet')).toHaveLength(30)
        })

        it.each([
            ['탭', () => raw.tabs.delete('RAW_EMPLOYEE_SHEET'), "RAW 스프레드시트에 '인사_명부' 탭이 없습니다"],
            ['헤더', () => raw.tabs.get('RAW_RETIRED_EMPLOYEE_SHEET')!.headers.pop(), "'RAW_RETIRED_EMPLOYEE_SHEET' 탭에 헤더가 없습니다: 사번"],
        ])('RAW %s이 없으면 200이고 FAILED와 이유가 남으며 두 탭은 그대로다', (_name, breakRaw, message) => {
            const before = data()
            breakRaw()

            const response = start()

            expect(response.status).toBe(200)
            expect(runOf(response)).toMatchObject({ result: 'FAILED', message, inserted: 0 })
            expect(runs()[0]).toEqual(response.data)
            expect(logsOf(1)).toMatchObject([{ level: 'ERROR', key: '', message }])
            expect(data()).toEqual(before)
            expect(systemLogs()).toEqual([['WARN', '직원 동기화 실패: 추가 0, 수정 0, 삭제 0, 복구 0, 건너뜀 0, 중복 0']])
        })

        it('저장 직전에 관리자가 아니게 됐으면 FAILED가 남고 두 탭은 그대로다', () => {
            const before = data()
            const read = raw.read.bind(raw)
            // 필터를 지난 뒤, RAW를 읽는 동안 권한을 잃는다
            vi.spyOn(raw, 'read').mockImplementationOnce((tab, headers) => {
                const [account] = rows('accountSheet')
                cradle.accountSheet.update('계정_id', { ...account, 권한_id: '4' })
                before[1] = rows('accountSheet')
                return read(tab, headers)
            })

            const response = start()

            expect(runOf(response)).toMatchObject({ result: 'FAILED', message: '관리자만 사용할 수 있습니다' })
            expect(data()).toEqual(before)
        })

        it('예상하지 못한 에러는 내용을 메시지, 로그, 응답에 담지 않는다', () => {
            vi.spyOn(cradle.employeeService, 'findAllForSync').mockImplementationOnce(() => {
                throw new DomainError('메일 형식이 아닙니다: secret@example.com')
            })

            const response = start()

            expect(runOf(response)).toMatchObject({ result: 'FAILED', message: '예상하지 못한 에러' })
            expect(JSON.stringify([response, rows('syncRunSheet'), rows('syncLogSheet'), savedLogs(cradle)])).not.toContain('secret@')
            expect(console.error).toHaveBeenCalledWith(expect.stringContaining('DomainError: 메일 형식이 아닙니다: secret@example.com'))
        })

        it('반영할 때 잠금을 얻지 못하면 FAILED가 남고 두 탭은 그대로다', () => {
            const before = data()
            const run = cradle.lock.run
            let count = 0
            // 시작 기록(1) 다음의 반영(2)
            vi.spyOn(cradle.lock, 'run').mockImplementation((task, waitMs) => {
                count += 1
                if (count === 2) {
                    throw new LockTimeoutError()
                }
                return run(task, waitMs)
            })

            const response = start()

            expect(runOf(response)).toMatchObject({ result: 'FAILED', message: '다른 작업이 진행 중입니다. 잠시 뒤 다시 시도해 주세요' })
            expect(data()).toEqual(before)
        })

        it('시작 기록 때 잠금을 얻지 못하면 기록 없이 400이다', () => {
            const before = data()
            vi.spyOn(cradle.lock, 'run').mockImplementationOnce(() => {
                throw new LockTimeoutError()
            })

            expect(start()).toEqual({
                status: 400, data: { code: 'INVALID', message: '다른 작업이 진행 중입니다. 잠시 뒤 다시 시도해 주세요' },
            })
            expect([rows('syncRunSheet'), rows('syncLogSheet')]).toEqual([[], []])
            expect(data()).toEqual(before)
        })

        it('시작 기록을 저장하지 못하면 아무것도 반영하지 않고 500이다', () => {
            const before = data()
            vi.spyOn(cradle.syncRunSheet, 'insertAll').mockImplementation(() => {
                throw new Error('저장 실패')
            })
            const read = vi.spyOn(raw, 'read')

            expect(start().status).toBe(500)
            expect(read).not.toHaveBeenCalled()
            expect(data()).toEqual(before)
            expect(systemLogs()).toEqual([])
        })

        it.each([
            ['로그', () => vi.spyOn(cradle.syncLogSheet, 'appendAll')],
            ['결과', () => vi.spyOn(cradle.syncRunSheet, 'update')],
        ])('%s를 저장하지 못하면 500이고 RUNNING으로 남으며, 다시 저장하거나 FAILED로 적지 않는다', (_name, getSpy) => {
            const spy = getSpy().mockImplementation(() => {
                throw new Error('저장 실패')
            })

            expect(start().status).toBe(500)
            expect(spy).toHaveBeenCalledOnce()
            expect(rows('syncRunSheet')).toMatchObject([{ 결과: 'RUNNING', 종료시각: '' }])
            expect(rows('employeeSheet')).toHaveLength(3)
            expect(systemLogs()).toEqual([['INFO', '직원 동기화 성공: 추가 2, 수정 0, 삭제 0, 복구 0, 건너뜀 0, 중복 0']])
        })

        /** 바깥에서 거는 잠금마다 몇 번째인지와 기다리는 시간을 넘긴다. 에러를 내면 얻지 못한 것이다. */
        function onLock(acquire: (count: number, waitMs: number) => void, onRelease = () => {}): void {
            const lock = cradle.lock as FakeLock
            const run = lock.run
            let count = 0
            vi.spyOn(lock, 'run').mockImplementation((task, waitMs) => {
                if (lock.locked) {
                    return run(task, waitMs)
                }
                count += 1
                acquire(count, waitMs ?? 10_000)
                try {
                    return run(task, waitMs)
                } finally {
                    onRelease()
                }
            })
        }

        const timeout = () => {
            throw new LockTimeoutError()
        }

        it('다른 작업이 10초 넘게 잠금을 잡고 있어도, 실패한 실행은 60초까지 기다려 FAILED를 남긴다', () => {
            const before = data()
            const waits: number[] = []
            onLock((count, waitMs) => {
                waits.push(waitMs)
                // 시작 기록 뒤로는 다른 작업이 잠금을 잡고 있다
                if (count > 1 && waitMs < 60_000) {
                    timeout()
                }
            })

            const response = start()

            expect(response.status).toBe(200)
            expect(runOf(response)).toMatchObject({ result: 'FAILED', message: '다른 작업이 진행 중입니다. 잠시 뒤 다시 시도해 주세요' })
            expect(waits.slice(0, 3)).toEqual([10_000, 10_000, 60_000])
            expect(logsOf(1)).toMatchObject([{ level: 'ERROR' }])
            expect(data()).toEqual(before)
        })

        it('반영을 마치기 전에는 잠금을 풀지 않아, 뒤이은 작업이 잠금을 잡아도 결과와 로그를 잃지 않는다', () => {
            onLock((count) => {
                if (count > 2) {
                    timeout()
                }
            })

            const response = start()

            expect(runOf(response)).toMatchObject({ result: 'SUCCESS', inserted: 2 })
            expect(rows('syncLogSheet')).toHaveLength(2)
        })

        it('성공하면 반영, 로그, 결과를 한 잠금 안에서 저장한다', () => {
            const events: string[] = []
            onLock(() => events.push('잠금'), () => events.push('풀기'))
            const watch = (name: string, sheet: SheetClient, method: 'insertAll' | 'appendAll' | 'update') => {
                const original = sheet[method] as (...args: unknown[]) => unknown
                vi.spyOn(sheet, method).mockImplementation(((...args: unknown[]) => {
                    events.push(name)
                    return original(...args)
                }) as never)
            }
            watch('직원', cradle.employeeSheet, 'insertAll')
            watch('계정', cradle.accountSheet, 'insertAll')
            watch('로그', cradle.syncLogSheet, 'appendAll')
            watch('결과', cradle.syncRunSheet, 'update')

            start()

            expect(events.slice(0, 8)).toEqual(['잠금', '풀기', '잠금', '직원', '계정', '로그', '결과', '풀기'])
        })

        it('반영도 결과 저장도 실패하면 500이고, 원래 에러가 stack과 함께 GAS 실행 기록에 남는다', () => {
            const error = new Error('원래 실패')
            vi.spyOn(cradle.employeeService, 'findAllForSync').mockImplementationOnce(() => {
                throw error
            })
            onLock((count) => {
                if (count === 3) {
                    timeout()
                }
            })

            expect(start().status).toBe(500)
            expect(console.error).toHaveBeenCalledWith(`[employee] ${error.stack}`)
            expect(rows('syncRunSheet')).toMatchObject([{ 결과: 'RUNNING' }])
            expect(systemLogs()).toEqual([['WARN', '직원 동기화 실패: 추가 0, 수정 0, 삭제 0, 복구 0, 건너뜀 0, 중복 0']])
        })

        it.each([
            ['직원', 'employeeSheet', 1, 1],
            ['계정', 'accountSheet', 3, 1],
        ] as const)('%s 저장 중에 실패하면 일부 저장 안내를 붙여 FAILED로 남기고, 다시 실행하면 맞춰진다', (_name, sheet, employees, accounts) => {
            const message = '예상하지 못한 에러. 일부만 저장됐을 수 있습니다. 다시 실행해 주세요'
            vi.spyOn(cradle[sheet], 'insertAll').mockImplementationOnce(() => {
                throw new Error('저장 실패 secret@example.com')
            })

            const response = start()

            expect(response.status).toBe(200)
            expect(runOf(response)).toMatchObject({ result: 'FAILED', message, inserted: 0 })
            expect(runs()[0]).toEqual(response.data)
            expect(logsOf(1)).toMatchObject([{ level: 'ERROR', key: '', message }])
            expect(JSON.stringify([response, logsOf(1), savedLogs(cradle)])).not.toContain('secret@')
            expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/Error: 저장 실패 secret@example\.com\n\s+at /))
            expect([rows('employeeSheet').length, rows('accountSheet').length]).toEqual([employees, accounts])

            expect(runOf(start())).toMatchObject({ result: 'SUCCESS', message: '' })
            expect([rows('employeeSheet').length, rows('accountSheet').length]).toEqual([3, 3])
        })

        it('우리가 만든 에러도 저장 중에 났으면 이유 뒤에 안내를 붙인다', () => {
            vi.spyOn(cradle.accountSheet, 'insertAll').mockImplementationOnce(() => {
                throw new ConfigError("'sequences' 탭에 table=직원_계정 행이 없습니다")
            })

            expect(runOf(start()).message).toBe(
                "'sequences' 탭에 table=직원_계정 행이 없습니다. 일부만 저장됐을 수 있습니다. 다시 실행해 주세요",
            )
        })

        /** `동기화_로그`만 실제 SheetClient로 바꾼다. header가 null이면 탭이 없다. 읽은 범위를 반환한다. */
        function useRealLogSheet(header: string[] | null): number[][] {
            const reads: number[][] = []
            const sheet = header && {
                getLastColumn: () => header.length,
                getRange: (row: number, column: number, rowCount: number, columnCount: number) => {
                    reads.push([row, column, rowCount, columnCount])
                    return { getValues: () => [header] }
                },
                // 쌓인 로그 전체를 읽으면 실패한다
                getDataRange: () => {
                    throw new Error('전체를 읽음')
                },
            }
            vi.stubGlobal('PropertiesService', { getScriptProperties: () => ({ getProperty: () => 'id' }) })
            vi.stubGlobal('SpreadsheetApp', { openById: () => ({ getSheetByName: () => sheet }) })
            container.register({ syncLogSheet: asValue(new GoogleSheetClient('동기화_로그', SYNC_LOG_HEADERS)) })
            container.cache.clear()
            return reads
        }

        it.each([
            ['탭', null],
            ['헤더', ['실행_id', '레벨', '사번', '등록시각']],
        ])('동기화_로그의 %s이 없으면 500이고 실행 기록도 반영도 없다', (_name, header) => {
            useRealLogSheet(header)
            const before = data()
            const read = vi.spyOn(raw, 'read')

            expect(start().status).toBe(500)
            expect(rows('syncRunSheet')).toEqual([])
            expect(data()).toEqual(before)
            expect(read).not.toHaveBeenCalled()
            expect(savedLogs(cradle).filter(([level]) => level === 'ERROR')).toEqual([
                ['ERROR', expect.stringContaining('동기화_로그')],
            ])
            vi.unstubAllGlobals()
        })

        it('시작할 때 동기화_로그는 헤더만 읽는다', () => {
            const reads = useRealLogSheet([...SYNC_LOG_HEADERS])

            cradle.syncRunService.start('employee')

            expect(reads).toEqual([[1, 1, 1, 5]])
            vi.unstubAllGlobals()
        })

        it('응답과 저장한 로그에 메일 주소가 없다', () => {
            setRoster([person('1'), person('2', { 메일: 'u1@example.com' }), person('3', { 메일: 'wrong@x' })])

            const response = start()

            expect(JSON.stringify([response, logsOf(1), rows('syncRunSheet'), savedLogs(cradle)])).not.toContain('@')
        })

        it.each([undefined, {}, { sync: 'job' }, { sync: ['employee'] }])('모르는 sync(%j)는 400이고 기록이 남지 않는다', (body) => {
            expect(send('POST', '/admin/syncs', { data: body }).status).toBe(400)
            expect(rows('syncRunSheet')).toEqual([])
        })

        it.each([undefined, '', '0', 'abc', '1.5'])('run_id가 %j면 400이다', (runId) => {
            const params = runId === undefined ? undefined : { run_id: runId }

            expect(send('GET', '/admin/syncs/logs', { params }).status).toBe(400)
        })

        it.each([['로그인하지 않으면', () => '', 401], ['관리자가 아니면', () => loginAsUser(), 403]])(
            '%s 모든 API가 거부되고 동기화가 실행되지 않는다', (_name, getToken, code) => {
                token = getToken()
                const read = vi.spyOn(raw, 'read')

                expect([start(), send('GET', '/admin/syncs'), send('GET', '/admin/syncs/logs', { params: { run_id: '1' } }), status()]
                    .map((response) => response.status)).toEqual([code, code, code, code])
                expect(read).not.toHaveBeenCalled()
                expect(rows('syncRunSheet')).toEqual([])
            })

        const loginAsUser = () => cradle.sessionService.create(createAccount(cradle, 'user@example.com', 4).account_id).accessToken
    })

    describe('현황', () => {
        it('실행한 적이 없으면 last_success_at과 last_run이 null이다', () => {
            expect(status()).toEqual({
                status: 200,
                data: { raw: { count: 2, message: null }, cleaned: { count: 0 }, last_success_at: null, last_run: null },
            })
        })

        it('RAW는 명부의 사번을 중복 없이 세고, 사번 없는 행과 퇴사자명부는 보지 않는다', () => {
            setRoster([person('1'), person('1'), person('2'), person('')], ['1', '9'])
            const read = vi.spyOn(raw, 'read')

            expect(status().data).toMatchObject({ raw: { count: 2 } })
            expect(read.mock.calls.map(([tab]) => tab.sheetNameProperty)).toEqual(['RAW_EMPLOYEE_SHEET'])
        })

        it('정제 직원 수에는 임의 사용자와 삭제된 직원이 없고, 따로 나오지도 않는다', () => {
            start()
            const [employee] = rows('employeeSheet').filter((record) => record.사번 === '2')
            cradle.employeeService.softDelete(Number(employee.직원_id))

            expect((status().data as { cleaned: object }).cleaned).toEqual({ count: 1 })
        })

        it('정제 직원 수에는 번호가 잘못된 행이 들어가지 않는다', () => {
            start()
            const [employee] = rows('employeeSheet').filter((record) => record.사번 === '2')
            cradle.employeeSheet.append({ ...employee, 직원_id: 'x', 사번: '3' })

            expect((status().data as { cleaned: object }).cleaned).toEqual({ count: 2 })
        })

        it('마지막 실행이 실패해도 그전에 성공한 시각을 최근 50건 밖에서도 찾는다', () => {
            const succeeded = runOf(start())
            raw.tabs.delete('RAW_RETIRED_EMPLOYEE_SHEET')
            let last = succeeded
            for (let i = 0; i < 50; i += 1) {
                last = runOf(start())
            }

            expect(status().data).toMatchObject({ last_success_at: succeeded.finished_at, last_run: last })
            expect(last.result).toBe('FAILED')
        })

        it.each([
            ['탭이 없으면 그 이유를', () => raw.tabs.delete('RAW_EMPLOYEE_SHEET'), "RAW 스프레드시트에 '인사_명부' 탭이 없습니다"],
            ['그 외 에러는 정해진 안내를', () => vi.spyOn(raw, 'read').mockImplementation(() => {
                throw new Error('시트 ID abc를 열 수 없습니다')
            }), 'RAW 시트를 읽지 못했습니다'],
        ])('명부를 읽지 못해도 200이고 %s 보낸다', (_name, breakRaw, message) => {
            start()
            const before = status().data as object
            breakRaw()

            expect(status()).toEqual({ status: 200, data: { ...before, raw: { count: null, message } } })
        })
    })
})
