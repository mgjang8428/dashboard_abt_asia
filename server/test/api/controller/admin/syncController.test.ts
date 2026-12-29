import { asValue } from 'awilix/browser'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SyncStatusResponse } from '../../../../src/api/dto/admin/syncDto.ts'
import type { ApiRequest, ApiResponse } from '../../../../src/api/types.ts'
import { ConfigError, DomainError, LockTimeoutError } from '../../../../src/common/errors.ts'
import { GoogleRawSheetClient } from '../../../../src/common/sheet/rawSheetClient.ts'
import { GoogleSheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import type { SheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import type { SheetRecord } from '../../../../src/common/sheet/sheetFormat.ts'
import { container, type Cradle } from '../../../../src/config/container.ts'
import type { SyncLogResult, SyncRunResult } from '../../../../src/domain/sync/dto/syncDto.ts'
import { INVITATION_HEADERS } from '../../../../src/domain/invitation/repository/mapper/invitationMapper.ts'
import { RAW_EMPLOYEE_HEADERS } from '../../../../src/domain/sync/repository/mapper/rawEmployeeMapper.ts'
import { SYNC_LOG_HEADERS } from '../../../../src/domain/sync/repository/mapper/syncLogMapper.ts'
import { serverApi } from '../../../../src/main.ts'
import { beforeNextLock, createAccount, insertInvitation, registerFakes, savedLogs, type FakeLock, type FakeRawSheetClient } from '../../../support/fakes.ts'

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

    const createCustomUser = (email: string) => cradle.accountService.createCustomUser({
        name: '외부', email, role_id: 3, corporation: '', team: '', part: '', requester_id: adminId,
    })
    const send = (method: ApiRequest['method'], url: string, extra: Partial<ApiRequest> = {}) => serverApi({ method, url, token, ...extra })
    const start = () => send('POST', '/admin/syncs', { data: { sync: 'employee' } })
    const runOf = (response: ApiResponse) => response.data as SyncRunResult
    const runs = () => send('GET', '/admin/syncs').data as SyncRunResult[]
    const logsOf = (runId: number) => send('GET', '/admin/syncs/logs', { params: { run_id: String(runId) } }).data as SyncLogResult[]
    const status = () => send('GET', '/admin/syncs/status')
    const rows = (sheet: 'employeeSheet' | 'accountSheet' | 'syncRunSheet' | 'syncLogSheet') => cradle[sheet].read().rows.map((row) => row.record)
    const data = () => [rows('employeeSheet'), rows('accountSheet')]
    const systemLogs = () => savedLogs(cradle).filter(([, message]) => message.startsWith('직원 동기화'))
    /** 이메일로 초대하면서 등록한 것처럼 성명이 빈 임의 사용자를 만든다. */
    const createNameless = (email: string) => {
        const { employee_id } = cradle.employeeService.create({
            employee_no: '', name: '', corporation: '', team: '', part: '', joined_on: '', english_nickname: '',
            position: '', job: '', category: '',
        })
        cradle.accountService.create({ employee_id, email, role_id: 3 })
        return employee_id
    }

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

        it('RAW_DATA_SHEETS 속성이 없으면 FAILED와 이유가 남고 두 탭은 그대로다', () => {
            container.register({ rawSheetClient: asValue(new GoogleRawSheetClient()) })
            container.cache.clear()
            vi.stubGlobal('PropertiesService', { getScriptProperties: () => ({ getProperty: () => null }) })
            const before = data()

            const response = start()

            expect(response.status).toBe(200)
            expect(runOf(response)).toMatchObject({ result: 'FAILED', message: '스크립트 속성 RAW_DATA_SHEETS가 없습니다' })
            expect(data()).toEqual(before)
            vi.unstubAllGlobals()
        })

        it('건너뛰거나 중복인 행이 있어도 실패한 실행의 건수는 모두 0이다', () => {
            setRoster([person('1'), person('1', { 메일: '' }), person('2', { 성명: '' }), person('3')])
            vi.spyOn(cradle.accountSheet, 'insertAll').mockImplementationOnce(() => {
                throw new Error('저장 실패')
            })

            start()

            expect(runs()[0]).toMatchObject({
                result: 'FAILED', inserted: 0, updated: 0, deleted: 0, restored: 0, skipped: 0, duplicated: 0,
            })
        })

        it('저장 직전에 관리자가 아니게 됐으면 FAILED가 남고 두 탭은 그대로다', () => {
            const before = data()
            const read = raw.read.bind(raw)
            // 필터를 지난 뒤, RAW를 읽는 동안 권한을 잃는다
            vi.spyOn(raw, 'read').mockImplementationOnce((tab, headers) => {
                const [account] = rows('accountSheet')
                cradle.accountSheet.update('계정_id', { ...account, 권한_id: '3' })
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

        const loginAsUser = () => cradle.sessionService.create(createAccount(cradle, 'user@example.com', 3).account_id).accessToken
    })

    describe('현황', () => {
        it('실행한 적이 없으면 last_success_at과 last_run이 null이고, 지금 동기화하면 반영될 수를 알린다', () => {
            expect(status()).toEqual({
                status: 200,
                data: {
                    raw: {
                        count: 2, row_count: 2, duplicate_count: 0, no_employee_no_count: 0, skipped_count: 0, message: null,
                    },
                    cleaned: { count: 0 }, pending: { inserted: 2, updated: 0, deleted: 0, restored: 0 },
                    last_success_at: null, last_run: null,
                },
            })
        })

        it('RAW는 명부의 사번을 중복 없이 세고, 사번 없는 행과 퇴사자명부에만 있는 사람은 세지 않는다', () => {
            setRoster([person('1'), person('1', { 메일: '' }), person('2'), person('')], ['1', '9'])
            const read = vi.spyOn(raw, 'read')

            expect(status().data).toMatchObject({ raw: { count: 2 } })
            expect(read.mock.calls.map(([tab]) => tab.sheetNameProperty)).toEqual(['RAW_EMPLOYEE_SHEET', 'RAW_RETIRED_EMPLOYEE_SHEET'])
        })

        it.each([
            ['중복만 있으면', ['1', '1', '1', '2'], { count: 2, row_count: 4, duplicate_count: 2, no_employee_no_count: 0, skipped_count: 0 }],
            ['사번 없는 행만 있으면', ['1', '2', ''], { count: 2, row_count: 3, duplicate_count: 0, no_employee_no_count: 1, skipped_count: 0 }],
            ['둘 다 있으면', ['1', '1', '2', '', ''], { count: 2, row_count: 5, duplicate_count: 1, no_employee_no_count: 2, skipped_count: 0 }],
            ['명부가 비었으면', [], { count: 0, row_count: 0, duplicate_count: 0, no_employee_no_count: 0, skipped_count: 0 }],
        ])('RAW의 행 수가 직원 수와 다른 이유를 %s 나눠 센다', (_name, employeeNos, expected) => {
            // 같은 사번의 두 번째 행부터는 겸직 행처럼 메일이 없다
            setRoster(employeeNos.map((employeeNo, index) => person(employeeNo, employeeNos.indexOf(employeeNo) === index ? {} : { 메일: '' })))
            const read = vi.spyOn(raw, 'read')

            const counts = (status().data as SyncStatusResponse).raw

            expect(counts).toEqual({ ...expected, message: null })
            expect(counts.row_count).toBe(counts.count! + counts.duplicate_count! + counts.no_employee_no_count! + counts.skipped_count!)
            expect(read).toHaveBeenCalledTimes(2)
        })

        it('아무 시트에도 쓰지 않고, 잠금을 잡지 않고, 동기화 로그를 남기지 않는다', () => {
            start()
            setRoster([person('1', { 팀: '새 팀' }), person('3'), person('4', { 성명: '' }), person('')], ['1', ''])
            const sheets = ['employeeSheet', 'accountSheet', 'syncRunSheet', 'syncLogSheet'] as const
            const writes = sheets.flatMap((name) => (['insert', 'insertAll', 'append', 'appendAll', 'update', 'updateAll', 'deleteRows'] as const)
                .map((method) => vi.spyOn(cradle[name], method)))
            const reads = (['employeeSheet', 'accountSheet'] as const).map((name) => vi.spyOn(cradle[name], 'read'))
            const warn = vi.spyOn(cradle.syncLogger, 'warn')
            const info = vi.spyOn(cradle.syncLogger, 'info')
            const lockCount = (cradle.lock as FakeLock).count
            vi.mocked(console.warn).mockClear()
            // 필터의 인증이 읽는 것은 빼고 센다
            const service = cradle.employeeSyncService

            const result = service.findStatus(adminId)

            expect(result.pending).toEqual({ inserted: 1, updated: 1, deleted: 1, restored: 0 })
            expect(reads.map((spy) => spy.mock.calls.length)).toEqual([1, 1])
            writes.forEach((spy) => expect(spy).not.toHaveBeenCalled())
            expect(warn).not.toHaveBeenCalled()
            expect(info).not.toHaveBeenCalled()
            expect(console.warn).not.toHaveBeenCalled()
            expect(cradle.syncLogger.take()).toEqual([])
            expect((cradle.lock as FakeLock).count).toBe(lockCount)
        })

        it('pending은 바로 실행한 결과와 같고, 실행 뒤에는 모두 0이며 두 직원 수가 같다', () => {
            setRoster([person('1'), person('2'), person('3'), person('4')])
            start()
            // 사번 4를 지워 두었다가 되돌리면 복구다
            setRoster([person('1'), person('2'), person('3')])
            start()
            createCustomUser('guest@example.com')
            setRoster([
                person('1', { 팀: '새 팀' }), person('2', { 메일: 'guest@example.com' }), person('4'), person('5'),
                person('6', { 메일: 'guest@example.com' }), person('7'), person('7'), person(''),
            ])

            const before = status().data as SyncStatusResponse
            const { inserted, updated, deleted, restored } = runOf(start())
            const after = status().data as SyncStatusResponse

            expect(before.pending).toEqual({ inserted: 1, updated: 1, deleted: 1, restored: 1 })
            expect({ inserted, updated, deleted, restored }).toEqual(before.pending)
            expect(before.raw).toEqual({
                count: 4, row_count: 8, duplicate_count: 0, no_employee_no_count: 1, skipped_count: 3, message: null,
            })
            expect(after.pending).toEqual({ inserted: 0, updated: 0, deleted: 0, restored: 0 })
            expect(after.raw).toEqual(before.raw)
            expect(after.cleaned.count).toBe(after.raw.count)
        })

        it('직원 수가 같아도 팀만 다르면 pending.updated가 0이 아니다', () => {
            start()
            setRoster([person('1', { 팀: '새 팀' }), person('2')])

            expect(status().data).toMatchObject({
                raw: { count: 2 }, cleaned: { count: 2 }, pending: { inserted: 0, updated: 1, deleted: 0, restored: 0 },
            })
        })

        it('실행한 본인만 명부에 없으면 두 직원 수는 1명 다르고 pending은 모두 0이다', () => {
            start()
            // 요청자를 사번이 있는 직원으로 만든다
            cradle.employeeService.update(cradle.accountService.findById(adminId)!.employee_id, { employee_no: 'A1' })

            expect(status().data).toMatchObject({
                raw: { count: 2 }, cleaned: { count: 3 }, pending: { inserted: 0, updated: 0, deleted: 0, restored: 0 },
            })
        })

        it.each([
            ['성명이 없으면', [person('1'), person('2', { 성명: '' })], { count: 2, skipped_count: 0, duplicate_count: 0 }],
            ['행을 하나로 정하지 못해도', [person('1'), person('2'), person('2')], { count: 2, skipped_count: 0, duplicate_count: 1 }],
            ['정제에 없고 성명이 없으면', [person('1'), person('3', { 성명: '' }), person('3', { 메일: '' })], { count: 1, skipped_count: 1, duplicate_count: 1 }],
            ['정제에 없고 행을 하나로 정하지 못하면', [person('1'), person('3'), person('3')], { count: 1, skipped_count: 2, duplicate_count: 0 }],
        ])('건너뛰는 사람은 %s 정제에 있으면 직원 수로, 없으면 건너뛴 행으로 센다', (_name, people, expected) => {
            start()
            setRoster(people)

            const { raw: counts } = status().data as SyncStatusResponse

            expect(counts).toMatchObject(expected)
            expect(counts.row_count).toBe(counts.count! + counts.duplicate_count! + counts.no_employee_no_count! + counts.skipped_count!)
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
            ['명부 탭이 없으면 그 이유를', () => raw.tabs.delete('RAW_EMPLOYEE_SHEET'), "RAW 스프레드시트에 '인사_명부' 탭이 없습니다"],
            ['퇴사자명부 탭만 없어도 그 이유를', () => raw.tabs.delete('RAW_RETIRED_EMPLOYEE_SHEET'), "RAW 스프레드시트에 '인사_퇴사자명부' 탭이 없습니다"],
            ['그 외 에러는 정해진 안내를', () => vi.spyOn(raw, 'read').mockImplementation(() => {
                throw new Error('시트 ID abc를 열 수 없습니다')
            }), 'RAW 시트를 읽지 못했습니다'],
        ])('명부를 읽지 못해도 200이고 %s 보낸다', (_name, breakRaw, message) => {
            start()
            const before = status().data as object
            breakRaw()

            expect(status()).toEqual({
                status: 200,
                data: {
                    ...before,
                    raw: {
                        count: null, row_count: null, duplicate_count: null, no_employee_no_count: null, skipped_count: null, message,
                    },
                    pending: null,
                },
            })
        })
    })

    describe('초기화', () => {
        const reset = (body: unknown = { sync: 'employee' }) => send('POST', '/admin/syncs/reset', { data: body })
        const resetLogs = () => savedLogs(cradle).filter(([, message]) => message.startsWith('직원 동기화 초기화'))
        const accountOf = (email: string) => rows('accountSheet').find((record) => record.이메일 === email)!
        const loginAs = (accountId: number) => cradle.sessionService.create(accountId)

        /** 동기화한 직원의 계정을 활성으로 바꾸고 계정 번호를 반환한다. */
        function activate(email: string, roleId = 3): number {
            const accountId = Number(accountOf(email).계정_id)
            cradle.accountService.changeStatus({ account_id: accountId, status: 'ACTIVE', requester_id: adminId })
            if (roleId !== 3) {
                cradle.accountService.changeRole({ account_id: accountId, role_id: roleId, requester_id: adminId })
            }
            return accountId
        }

        it('사번이 있는 직원과 계정을 소프트 삭제된 행까지 지우고 지운 행 수를 돌려준다', () => {
            start()
            // 2번은 명부에서 빠져 소프트 삭제된다
            setRoster([person('1'), person('3')])
            start()

            expect(reset()).toEqual({ status: 200, data: { employees: 3, accounts: 3, invitations: 0 } })
            expect(rows('employeeSheet').map((record) => record.사번)).toEqual([''])
            expect(rows('accountSheet').map((record) => record.이메일)).toEqual(['admin@example.com'])
        })

        it('임의 사용자, 요청자 본인, 동기화 기록, 로그, 세션은 그대로다', () => {
            const custom = createAccount(cradle, 'custom@example.com')
            const removed = createAccount(cradle, 'removed@example.com')
            cradle.accountService.softDeleteCustomUser({ account_id: removed.account_id, requester_id: adminId })
            start()
            // 요청자가 사번이 있는 직원인 경우
            const ownId = cradle.accountService.findById(adminId)!.employee_id
            cradle.employeeService.update(ownId, { employee_no: 'A1' })
            const kept = () => [
                rows('employeeSheet').filter((record) => record.사번 === '' || record.사번 === 'A1'),
                rows('accountSheet').filter((record) => !/^u\d/.test(record.이메일)),
                rows('syncRunSheet'), rows('syncLogSheet'), cradle.sessionSheet.read().rows,
            ]
            const before = kept()

            expect(reset().data).toEqual({ employees: 2, accounts: 2, invitations: 0 })

            expect(kept()).toEqual(before)
            expect(rows('employeeSheet')).toEqual(before[0])
            expect(rows('accountSheet')).toEqual(before[1])
            expect(cradle.accountService.findById(custom.account_id)).not.toBeNull()
            expect(send('GET', '/admin/syncs').status).toBe(200)
        })

        it('다른 관리자가 직원이면 지워지고 그 사람의 남은 토큰은 401이다', () => {
            start()
            const otherToken = loginAs(activate('u1@example.com', 1)).accessToken
            expect(send('GET', '/admin/syncs', { token: otherToken }).status).toBe(200)

            reset()

            expect(send('GET', '/admin/syncs', { token: otherToken }).status).toBe(401)
        })

        it('다시 동기화하면 직원 번호는 남은 직원 다음부터, 계정은 지운 번호 다음부터 차단·일반으로 생긴다', () => {
            start()
            const deletedIds = rows('accountSheet').slice(1).map((record) => Number(record.계정_id))
            activate('u1@example.com')

            reset()
            start()

            expect(rows('employeeSheet').map((record) => record.직원_id)).toEqual(['1', '2', '3'])
            const created = rows('accountSheet').slice(1)
            expect(created).toMatchObject([{ 상태: '차단', 권한_id: '3', sub: '' }, { 상태: '차단', 권한_id: '3', sub: '' }])
            expect(created.map((record) => Number(record.계정_id))).toEqual([Math.max(...deletedIds) + 1, Math.max(...deletedIds) + 2])
        })

        it('last_num이 탭의 번호보다 작아도 지운 계정 번호를 다시 쓰지 않는다', () => {
            const [admin] = rows('accountSheet')
            const [own] = rows('employeeSheet')
            // 사람이 직접 넣은 행은 last_num을 올리지 않는다
            cradle.employeeSheet.append({ ...own, 직원_id: '50', 사번: '9' })
            cradle.accountSheet.append({ ...admin, 계정_id: '70', 직원_id: '50', 이메일: 'manual@example.com' })

            expect(reset().data).toEqual({ employees: 1, accounts: 1, invitations: 0 })
            start()

            expect(rows('accountSheet').slice(1).map((record) => record.계정_id)).toEqual(['71', '72'])
            expect(rows('employeeSheet').slice(1).map((record) => record.직원_id)).toEqual(['2', '3'])
        })

        it('직원 행이 없는 계정이 남아 있어도 다시 동기화한 새 직원에게 연결되지 않는다', () => {
            const [admin] = rows('accountSheet')
            // 시트에서 직원 행만 지운 경우
            cradle.accountSheet.append({ ...admin, 계정_id: '70', 직원_id: '40', 이메일: 'orphan@example.com' })
            // 소프트 삭제된 계정이 가리키는 번호도 피한다
            cradle.accountSheet.append({ ...admin, 계정_id: '71', 직원_id: '50', 이메일: 'gone@example.com', 삭제시각: '2026-12-22T10:00:00+09:00' })
            const orphans = rows('accountSheet').slice(1)

            reset()
            start()

            expect(rows('employeeSheet').slice(1).map((record) => record.직원_id)).toEqual(['51', '52'])
            expect(rows('accountSheet').slice(1, 3)).toEqual(orphans)
            expect(rows('accountSheet').slice(3).map((record) => record.직원_id)).toEqual(['51', '52'])
        })

        it('본인 직원에 연결된 계정이 둘이면 둘 다 남는다', () => {
            start()
            const [admin] = rows('accountSheet')
            cradle.accountSheet.append({ ...admin, 계정_id: '70', 이메일: 'second@example.com' })
            const own = () => rows('accountSheet').filter((record) => record.직원_id === admin.직원_id)
            const before = own()

            expect(reset().data).toEqual({ employees: 2, accounts: 2, invitations: 0 })

            expect(before).toHaveLength(2)
            expect(rows('accountSheet')).toEqual(before)
        })

        it.each([
            ['직원', 'employeeSheet', '행이 없으면', null],
            ['직원', 'employeeSheet', 'last_num이 숫자가 아니면', 'x'],
            ['직원_계정', 'accountSheet', '행이 없으면', null],
            ['직원_계정', 'accountSheet', 'last_num이 숫자가 아니면', 'x'],
        ] as const)('sequences에 %s(%s)의 %s 500이고 지우지 않으며 초기화 로그가 없다', (tab, sheet, _problem, lastNum) => {
            start()
            const values = [['table', 'last_num'], ...(lastNum === null ? [] : [[tab, lastNum]])]
            const sequences = { getDataRange: () => ({ getValues: () => values }) }
            const real = new GoogleSheetClient(tab, [])
            vi.spyOn(cradle[sheet], 'checkLastNum').mockImplementation(() => real.checkLastNum())
            vi.stubGlobal('PropertiesService', { getScriptProperties: () => ({ getProperty: () => 'id' }) })
            vi.stubGlobal('SpreadsheetApp', { openById: () => ({ getSheetByName: () => sequences }) })
            const before = data()

            expect(reset().status).toBe(500)
            expect(data()).toEqual(before)
            expect(resetLogs()).toEqual([])
            vi.unstubAllGlobals()
        })

        it('지워진 사람의 토큰으로는 다시 동기화해 활성으로 바꾼 뒤에도 들어올 수 없다', () => {
            start()
            const tokens = loginAs(activate('u2@example.com', 1))

            reset()
            start()
            const newId = activate('u2@example.com', 1)

            expect(cradle.accountService.findById(newId)).toMatchObject({ status: 'ACTIVE' })
            expect(send('GET', '/admin/syncs', { token: tokens.accessToken }).status).toBe(401)
            expect(() => cradle.sessionService.refresh(tokens.refreshToken)).toThrow('다시 로그인해 주세요')
        })

        it('결과 한 줄만 WARN으로 남고 성명, 메일, 사번이 없으며 실행 기록은 늘지 않는다', () => {
            start()
            const runCount = rows('syncRunSheet').length

            reset()

            expect(resetLogs()).toEqual([['WARN', '직원 동기화 초기화 성공: 직원 2, 계정 2, 초대 0']])
            expect(rows('syncRunSheet')).toHaveLength(runCount)
        })

        it('지울 것이 없으면 200이고 0건을 남기며 직원 번호는 맞춘다', () => {
            const resetNum = vi.spyOn(cradle.employeeSheet, 'resetLastNum')

            expect(reset()).toEqual({ status: 200, data: { employees: 0, accounts: 0, invitations: 0 } })
            expect(resetNum).toHaveBeenCalledWith('직원_id', [cradle.accountService.findById(adminId)!.employee_id])
            expect(resetLogs()).toEqual([['WARN', '직원 동기화 초기화 성공: 직원 0, 계정 0, 초대 0']])
        })

        it('계정을 지운 뒤 직원을 지우다 실패하면 500이고 건수를 남기며, 다시 초기화하면 지워진다', () => {
            start()
            vi.spyOn(cradle.employeeSheet, 'deleteRows').mockImplementationOnce(() => {
                throw new Error('삭제 실패')
            })

            expect(reset().status).toBe(500)
            expect(resetLogs()).toEqual([['WARN', '직원 동기화 초기화 실패: 직원 0, 계정 2, 초대 0']])
            expect([rows('employeeSheet').length, rows('accountSheet').length]).toEqual([3, 1])

            expect(reset().data).toEqual({ employees: 2, accounts: 0, invitations: 0 })
            expect(rows('employeeSheet')).toHaveLength(1)
        })

        it('지우는 도중에 실패하면 그때까지 지운 건수를 남긴다', () => {
            start()
            vi.spyOn(cradle.accountSheet, 'deleteRows').mockImplementationOnce((_rowNumbers, onDeleted) => {
                onDeleted?.(1)
                throw new Error('삭제 실패')
            })
            const before = rows('employeeSheet')

            expect(reset().status).toBe(500)
            expect(resetLogs()).toEqual([['WARN', '직원 동기화 초기화 실패: 직원 0, 계정 1, 초대 0']])
            expect(rows('employeeSheet')).toEqual(before)
        })

        it.each([
            ['직원', 'employeeSheet', { 직원_id: 'x' }, "'직원' 탭 5행의 직원_id"],
            ['직원', 'employeeSheet', { 직원_id: '02' }, "'직원' 탭 3행의 직원_id, '직원' 탭 5행의 직원_id"],
            ['직원_계정', 'accountSheet', { 계정_id: '' }, "'직원_계정' 탭 5행의 계정_id"],
            ['직원_계정', 'accountSheet', { 직원_id: '1.5' }, "'직원_계정' 탭 5행의 직원_id"],
            ['직원_계정', 'accountSheet', { 권한_id: '일반' }, "'직원_계정' 탭 5행의 권한_id"],
            ['직원_계정', 'accountSheet', { 계정_id: '02' }, "'직원_계정' 탭 3행의 계정_id, '직원_계정' 탭 5행의 계정_id"],
        ] as const)('%s 탭(%s)의 번호가 %j인 행이 있으면 400과 위치를 알리고 지우지 않는다', (_tab, sheet, change, places) => {
            start()
            // 소프트 삭제된 행이어도 같다
            cradle[sheet].append({ ...rows(sheet)[1], 삭제시각: '2026-12-22T10:00:00+09:00', ...change })
            const before = data()

            expect(reset()).toEqual({
                status: 400,
                data: {
                    code: 'INVALID',
                    message: `번호가 잘못되거나 겹치는 행이 있어 초기화할 수 없습니다. 시트에서 고친 뒤 다시 시도해 주세요: ${places}`,
                },
            })
            expect(data()).toEqual(before)
            expect(resetLogs()).toEqual([])
        })

        it.each([
            ['모르는 sync', () => reset({ sync: 'job' }), 400],
            ['로그인하지 않음', () => send('POST', '/admin/syncs/reset', { token: '', data: { sync: 'employee' } }), 401],
            ['관리자가 아님', () => {
                const userToken = loginAs(createAccount(cradle, 'user@example.com').account_id).accessToken
                return send('POST', '/admin/syncs/reset', { token: userToken, data: { sync: 'employee' } })
            }, 403],
        ])('%s이면 거부하고 지우지 않으며 초기화 로그가 없다', (_name, request, code) => {
            start()
            const before = data().map((records) => records.slice(0, 3))

            expect(request().status).toBe(code)
            expect(data().map((records) => records.slice(0, 3))).toEqual(before)
            expect(resetLogs()).toEqual([])
        })

        it('잠금을 얻지 못하면 400이고 지우지 않으며 초기화 로그가 없다', () => {
            start()
            const before = data()
            vi.spyOn(cradle.lock, 'run').mockImplementationOnce(() => {
                throw new LockTimeoutError()
            })

            expect(reset()).toEqual({
                status: 400, data: { code: 'INVALID', message: '다른 작업이 진행 중입니다. 잠시 뒤 다시 시도해 주세요' },
            })
            expect(data()).toEqual(before)
            expect(resetLogs()).toEqual([])
        })

        it('잠금을 얻은 뒤 요청자가 관리자가 아니면 403이고 지우지 않는다', () => {
            start()
            let before: SheetRecord[][] = []
            beforeNextLock(cradle.lock, () => {
                const [account] = rows('accountSheet')
                cradle.accountSheet.update('계정_id', { ...account, 권한_id: '3' })
                before = data()
            })

            expect(reset().status).toBe(403)
            expect(data()).toEqual(before)
            expect(resetLogs()).toEqual([])
        })

        it('확인과 삭제, 직원 번호 초기화를 잠금 하나 안에서 한다', () => {
            start()
            const lock = cradle.lock as FakeLock
            /** 시트를 부를 때의 잠금 번호. 잠금 밖이면 0. */
            const calls: number[] = []
            const watch = (sheet: SheetClient, method: 'read' | 'checkLastNum' | 'raiseLastNum' | 'deleteRows' | 'resetLastNum') => {
                const original = sheet[method] as (...args: unknown[]) => unknown
                vi.spyOn(sheet, method).mockImplementation(((...args: unknown[]) => {
                    calls.push(lock.locked ? lock.count : 0)
                    return original(...args)
                }) as never)
            }
            // 인증 필터의 읽기를 빼려고 service를 바로 부른다
            watch(cradle.employeeSheet, 'read')
            watch(cradle.accountSheet, 'read')
            watch(cradle.employeeSheet, 'checkLastNum')
            watch(cradle.accountSheet, 'checkLastNum')
            watch(cradle.accountSheet, 'raiseLastNum')
            watch(cradle.invitationSheet, 'read')
            watch(cradle.accountSheet, 'deleteRows')
            watch(cradle.invitationSheet, 'deleteRows')
            watch(cradle.employeeSheet, 'deleteRows')
            watch(cradle.employeeSheet, 'resetLastNum')

            cradle.employeeResetService.reset(adminId)

            expect(calls.length).toBeGreaterThanOrEqual(10)
            expect(new Set(calls)).toEqual(new Set([lock.count]))
        })

        describe('면접관 초대 정리', () => {
            const preview = (params: Record<string, string> = { sync: 'employee' }) => send('GET', '/admin/syncs/reset', { params })
            const invitations = () => cradle.invitationSheet.read().rows.map((row) => row.record)
            const sheets = () => [...data(), invitations()]
            const employeeId = (employeeNo: string) => Number(rows('employeeSheet').find((record) => record.사번 === employeeNo)!.직원_id)
            const adminEmployeeId = () => cradle.accountService.findById(adminId)!.employee_id
            const invite = (postingId: string, participantId: number, inviterId = adminEmployeeId(), deletedAt = '') =>
                insertInvitation(cradle, postingId, participantId, deletedAt, inviterId)
            const postingIds = () => invitations().map((record) => record.공고_id)
            const canceledAt = '2026-12-22T10:00:00+09:00'

            it('지워지는 직원이 받은 초대, 취소한 초대, 없는 직원을 가리키는 초대를 지우고 그 수를 돌려준다', () => {
                start()
                invite('받음', employeeId('1'))
                invite('취소', employeeId('2'), adminEmployeeId(), canceledAt)
                invite('없음', 99)
                invite('본인', adminEmployeeId())

                expect(reset()).toEqual({ status: 200, data: { employees: 2, accounts: 2, invitations: 3 } })
                expect(postingIds()).toEqual(['본인'])
                expect(resetLogs()).toEqual([['WARN', '직원 동기화 초기화 성공: 직원 2, 계정 2, 초대 3']])
            })

            it('성명이 빈 임의 사용자는 동기화하고 초기화해도 직원, 계정, 초대가 남는다', () => {
                const guestId = createNameless('guest@example.com')
                invite('임의', guestId)
                const guestRows = () => [
                    rows('employeeSheet').find((record) => record.직원_id === String(guestId)),
                    rows('accountSheet').find((record) => record.직원_id === String(guestId)),
                    invitations().find((record) => record.참여자_id === String(guestId)),
                ]
                const before = guestRows()

                start()
                expect(guestRows()).toEqual(before)

                reset()
                expect(guestRows()).toEqual(before)
            })

            it('성명이 빈 임의 사용자를 명부로 채운 뒤 초기화하면 직원, 계정, 초대를 지운다', () => {
                const guestId = createNameless('u1@example.com')
                invite('채움', guestId)

                expect(runOf(start())).toMatchObject({ result: 'SUCCESS', updated: 1 })
                expect(rows('employeeSheet').find((record) => record.직원_id === String(guestId))).toMatchObject({ 사번: '1' })
                reset()

                expect(rows('employeeSheet').map((record) => record.직원_id)).not.toContain(String(guestId))
                expect(rows('accountSheet').map((record) => record.직원_id)).not.toContain(String(guestId))
                expect(invitations()).toEqual([])
            })

            it('임의 사용자와 본인이 받은 초대는 취소한 것까지, 초대한 사람이 지워져도 그대로다', () => {
                const customId = createCustomUser('custom@example.com').employee.employee_id
                start()
                invite('임의', customId, employeeId('1'))
                invite('임의취소', customId, employeeId('1'), canceledAt)
                invite('본인', adminEmployeeId(), employeeId('2'))
                invite('본인취소', adminEmployeeId(), employeeId('2'), canceledAt)
                const before = invitations()

                expect(reset().data).toEqual({ employees: 2, accounts: 2, invitations: 0 })
                expect(invitations()).toEqual(before)
            })

            it('새 직원_id는 남은 초대의 초대자_id와 겹치지 않고, 지운 초대의 초대자_id는 보지 않는다', () => {
                start()
                invite('남음', adminEmployeeId(), 40)
                invite('지움', employeeId('1'), 90)

                reset()
                start()

                expect(rows('employeeSheet').slice(1).map((record) => record.직원_id)).toEqual(['41', '42'])
            })

            it('다시 동기화한 새 직원에게 예전 초대가 이어지지 않는다', () => {
                start()
                const oldIds = [employeeId('1'), employeeId('2')]
                invite('예전1', oldIds[0])
                invite('예전2', oldIds[1])

                reset()
                start()

                // 직원 번호는 다시 쓰지만 초대는 남지 않는다
                expect([employeeId('1'), employeeId('2')]).toEqual(oldIds)
                for (const id of oldIds) {
                    expect(cradle.invitationService.findViewScopes({
                        is_admin: false, role_id: 3, employee_id: id, posting_ids: ['예전1', '예전2'],
                    })).toEqual(['NONE', 'NONE'])
                }
                expect(invitations()).toEqual([])
            })

            it('계정, 초대, 직원 순서로 지운 뒤 직원 번호를 되돌린다', () => {
                start()
                invite('공고', employeeId('1'))
                const order: string[] = []
                const watch = (sheet: SheetClient, name: string) => {
                    const { deleteRows, resetLastNum } = sheet
                    vi.spyOn(sheet, 'deleteRows').mockImplementation((rowNumbers, onDeleted) => {
                        order.push(name)
                        deleteRows(rowNumbers, onDeleted)
                    })
                    vi.spyOn(sheet, 'resetLastNum').mockImplementation((column, nums) => {
                        order.push(`${name} 번호`)
                        resetLastNum(column, nums)
                    })
                }
                watch(cradle.accountSheet, '계정')
                watch(cradle.invitationSheet, '초대')
                watch(cradle.employeeSheet, '직원')

                reset()

                expect(order).toEqual(['계정', '초대', '직원', '직원 번호'])
            })

            it.each([
                ['초대', 'invitationSheet', '직원 0, 계정 2, 초대 0', { employees: 2, accounts: 0, invitations: 2 }],
                ['직원', 'employeeSheet', '직원 0, 계정 2, 초대 2', { employees: 2, accounts: 0, invitations: 0 }],
            ] as const)('%s를 지우다 실패하면 500이고 번호를 되돌리지 않으며, 다시 초기화하면 지워진다', (_name, sheet, counts, retried) => {
                start()
                invite('공고1', employeeId('1'))
                invite('공고2', employeeId('2'))
                const resetNum = vi.spyOn(cradle.employeeSheet, 'resetLastNum')
                vi.spyOn(cradle[sheet], 'deleteRows').mockImplementationOnce(() => {
                    throw new Error('삭제 실패')
                })

                expect(reset().status).toBe(500)
                expect(resetNum).not.toHaveBeenCalled()
                expect(rows('employeeSheet')).toHaveLength(3)
                expect(resetLogs()).toEqual([['WARN', `직원 동기화 초기화 실패: ${counts}`]])

                expect(reset().data).toEqual(retried)
                expect(rows('employeeSheet')).toHaveLength(1)
                expect(invitations()).toEqual([])
                expect(resetNum).toHaveBeenCalledOnce()
            })

            it('초대를 지우는 도중에 실패하면 그때까지 지운 초대 수를 남긴다', () => {
                start()
                invite('공고1', employeeId('1'))
                invite('공고2', employeeId('2'))
                vi.spyOn(cradle.invitationSheet, 'deleteRows').mockImplementationOnce((_rowNumbers, onDeleted) => {
                    onDeleted?.(1)
                    throw new Error('삭제 실패')
                })

                expect(reset().status).toBe(500)
                expect(resetLogs()).toEqual([['WARN', '직원 동기화 초기화 실패: 직원 0, 계정 2, 초대 1']])
            })

            it.each([
                ['초대_id', ''],
                ['참여자_id', 'x'],
                ['초대자_id', '1.5'],
            ])('%s 칸이 %j인 행이 있으면 취소한 행이어도 GET과 POST 모두 400이고 세 탭은 그대로다', (column, value) => {
                start()
                invite('정상', employeeId('1'))
                cradle.invitationSheet.append({ ...invitations()[0], 삭제시각: canceledAt, [column]: value })
                const before = sheets()
                const error = {
                    status: 400,
                    data: {
                        code: 'INVALID',
                        message: `번호가 잘못되거나 겹치는 행이 있어 초기화할 수 없습니다. 시트에서 고친 뒤 다시 시도해 주세요: '면접관_초대' 탭 3행의 ${column}`,
                    },
                }

                expect(preview()).toEqual(error)
                expect(reset()).toEqual(error)
                expect(sheets()).toEqual(before)
                expect(resetLogs()).toEqual([])
            })

            it('초대_id가 겹쳐도 초기화하고, 지울 행만 지운다', () => {
                start()
                invite('남음', adminEmployeeId())
                cradle.invitationSheet.append({ ...invitations()[0], 공고_id: '지움', 참여자_id: String(employeeId('1')) })

                expect(preview().data).toEqual({ invitations: 1 })
                expect(reset().data).toEqual({ employees: 2, accounts: 2, invitations: 1 })
                expect(postingIds()).toEqual(['남음'])
            })

            it.each([
                ['탭', null],
                ['헤더', [['초대_id', '공고_id']]],
            ])('면접관_초대 %s이 없으면 GET과 POST 모두 500이고 지우지 않는다', (_name, values) => {
                start()
                const real = new GoogleSheetClient('면접관_초대', INVITATION_HEADERS)
                vi.spyOn(cradle.invitationSheet, 'read').mockImplementation(() => real.read())
                const sheet = values && { getDataRange: () => ({ getValues: () => values }) }
                vi.stubGlobal('PropertiesService', { getScriptProperties: () => ({ getProperty: () => 'id' }) })
                vi.stubGlobal('SpreadsheetApp', { openById: () => ({ getSheetByName: () => sheet }) })
                const before = data()

                expect(preview().status).toBe(500)
                expect(reset().status).toBe(500)
                expect(data()).toEqual(before)
                expect(resetLogs()).toEqual([])
                vi.unstubAllGlobals()
            })

            it('GET의 수는 바로 초기화해 지운 수와 같고, 시트에 쓰지 않으며 잠금을 잡지 않는다', () => {
                const customId = createCustomUser('custom@example.com').employee.employee_id
                start()
                invite('받음', employeeId('1'))
                invite('취소', employeeId('2'), adminEmployeeId(), canceledAt)
                invite('임의', customId)
                const before = sheets()
                const writes = [cradle.employeeSheet, cradle.accountSheet, cradle.invitationSheet].flatMap((sheet) => (
                    (['insert', 'insertAll', 'append', 'appendAll', 'update', 'updateAll', 'updateRow', 'delete', 'deleteRows',
                        'deleteAllRows', 'checkLastNum', 'raiseLastNum', 'resetLastNum'] as const).map((method) => vi.spyOn(sheet, method))
                ))
                const lockCount = (cradle.lock as FakeLock).count

                const response = preview()

                expect(response).toEqual({ status: 200, data: { invitations: 2 } })
                expect((cradle.lock as FakeLock).count).toBe(lockCount)
                writes.forEach((write) => expect(write).not.toHaveBeenCalled())
                expect(sheets()).toEqual(before)
                expect(resetLogs()).toEqual([])
                expect((reset().data as { invitations: number }).invitations).toBe(2)
            })

            it.each([
                ['모르는 sync', () => preview({ sync: 'job' }), 400],
                ['sync 없음', () => send('GET', '/admin/syncs/reset'), 400],
                ['로그인하지 않음', () => send('GET', '/admin/syncs/reset', { token: '', params: { sync: 'employee' } }), 401],
                ['관리자가 아님', () => {
                    const userToken = loginAs(createAccount(cradle, 'user@example.com').account_id).accessToken
                    return send('GET', '/admin/syncs/reset', { token: userToken, params: { sync: 'employee' } })
                }, 403],
            ])('GET은 %s이면 거부한다', (_name, request, code) => {
                expect(request().status).toBe(code)
            })
        })
    })
})
