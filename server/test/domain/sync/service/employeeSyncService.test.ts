import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import type { SheetRecord } from '../../../../src/common/sheet/sheetFormat.ts'
import { ConfigError, ForbiddenError, LockTimeoutError } from '../../../../src/common/errors.ts'
import { IdToken } from '../../../../src/domain/auth/entity/idToken.ts'
import { ACCOUNT_COLUMNS } from '../../../../src/domain/account/repository/mapper/accountMapper.ts'
import { EMPLOYEE_COLUMNS } from '../../../../src/domain/employee/repository/mapper/employeeMapper.ts'
import { RAW_EMPLOYEE_HEADERS } from '../../../../src/domain/sync/repository/mapper/rawEmployeeMapper.ts'
import type { SyncCountResult, SyncLogResult } from '../../../../src/domain/sync/dto/syncDto.ts'
import { createTestContainer, insertInvitation, type FakeRawSheetClient, type fakeGoogleOAuth } from '../../../support/fakes.ts'

const WARNING = '인사 명부와 퇴사자명부에 모두 있습니다'
const NONE: SyncCountResult = { inserted: 0, updated: 0, deleted: 0, restored: 0, skipped: 0, duplicated: 0 }

/** 인사 명부의 한 행. 메일은 따로 주지 않으면 `u<사번>@example.com`. */
function person(employeeNo: string, overrides: SheetRecord = {}): SheetRecord {
    return {
        사번: employeeNo, 법인명: '가짜법인', 성명: `직원${employeeNo}`, 영어닉네임: `Nick${employeeNo}`, 팀: '팀', 파트: '파트',
        직책: '직책', 직무: '직무', 구분: '구분', 그룹입사일: '2020-01-02', 메일: `u${employeeNo}@example.com`, ...overrides,
    }
}

describe('employeeSyncService', () => {
    let container: ReturnType<typeof createTestContainer>
    let adminId: number
    let employeeSheet: SheetClient
    let accountSheet: SheetClient

    /** 관리자 본인은 따로 넘기지 않으면 명부에 있다. */
    const admin = () => person('A', { 성명: '관리자', 메일: 'admin@example.com' })

    function setRoster(people: SheetRecord[], retired: string[] = [], { withAdmin = true } = {}): void {
        const raw = container.cradle.rawSheetClient as FakeRawSheetClient
        raw.tabs.set('RAW_EMPLOYEE_SHEET', { headers: [...RAW_EMPLOYEE_HEADERS], records: withAdmin ? [admin(), ...people] : people })
        raw.tabs.set('RAW_RETIRED_EMPLOYEE_SHEET', { headers: ['사번'], records: retired.map((사번) => ({ 사번 })) })
    }

    let logs: SyncLogResult[]
    /** 실행하고 저장된 로그를 logs에 담은 뒤 건수를 반환한다. 실패한 실행이면 원인이 된 에러를 던진다. */
    function sync(): SyncCountResult {
        const { employeeSyncService, syncRunService, syncLogger } = container.cradle
        const record = vi.spyOn(syncLogger, 'record')
        try {
            const run = employeeSyncService.run(adminId)
            logs = syncRunService.findLogs(run.run_id)
            if (run.result === 'FAILED') {
                throw record.mock.lastCall![1]
            }
            const { inserted, updated, deleted, restored, skipped, duplicated } = run
            return { inserted, updated, deleted, restored, skipped, duplicated }
        } finally {
            record.mockRestore()
        }
    }

    /** 명부를 바꾸고 동기화한다. */
    function syncWith(people: SheetRecord[], retired: string[] = []): SyncCountResult {
        setRoster(people, retired)
        return sync()
    }

    const messages = (level: SyncLogResult['level'], key?: string) =>
        logs.filter((log) => log.level === level && (key === undefined || log.key === key)).map((log) => log.message)

    const records = (sheet: SheetClient) => sheet.read().rows.map((row) => row.record)
    const employeesOf = (employeeNo: string) => records(employeeSheet).filter((record) => record.사번 === employeeNo)
    const employeeOf = (employeeNo: string) => employeesOf(employeeNo)[0]
    const accountsOf = (employeeNo: string) => {
        const ids = employeesOf(employeeNo).map((record) => record.직원_id)
        return records(accountSheet).filter((record) => ids.includes(record.직원_id))
    }
    const accountOf = (employeeNo: string) => accountsOf(employeeNo)[0]

    function patchAccount(employeeNo: string, values: SheetRecord): void {
        accountSheet.update(ACCOUNT_COLUMNS.account_id, { ...accountOf(employeeNo), ...values })
    }

    function patchEmployee(employeeNo: string, values: SheetRecord): void {
        employeeSheet.update(EMPLOYEE_COLUMNS.employee_id, { ...employeeOf(employeeNo), ...values })
    }

    const snapshot = () => ({ employees: records(employeeSheet), accounts: records(accountSheet) })

    beforeEach(() => {
        for (const method of ['log', 'info', 'warn', 'error'] as const) {
            vi.spyOn(console, method).mockImplementation(() => {})
        }
        container = createTestContainer()
        const { cradle } = container
        ;({ employeeSheet, accountSheet } = cradle)
        const { employee_id } = cradle.employeeService.create({
            employee_no: 'A', name: '관리자', corporation: '가짜법인', team: '팀', part: '파트', joined_on: '2020-01-02',
            english_nickname: 'NickA', position: '직책', job: '직무', category: '구분',
        })
        adminId = cradle.accountService.create({ employee_id, email: 'admin@example.com', role_id: 1 }).account_id
    })

    afterEach(() => vi.restoreAllMocks())

    describe('반영', () => {
        it('명부에만 있는 직원은 11개 값을 정한 열에 넣고, 차단·일반 계정을 하나씩 만든다', () => {
            const counts = syncWith([person('00123', { 메일: ' New@Example.COM ' }), person('2')])

            expect(counts).toEqual({ ...NONE, inserted: 2 })
            expect(employeeOf('00123')).toMatchObject({
                사번: '00123', 법인명: '가짜법인', 성명: '직원00123', 영어닉네임: 'Nick00123', 팀: '팀', 파트: '파트',
                직책: '직책', 직무: '직무', 구분: '구분', 입사일: '2020-01-02', 동기화_경고: '', 삭제시각: '',
            })
            for (const employeeNo of ['00123', '2']) {
                expect(accountsOf(employeeNo)).toHaveLength(1)
                expect(accountOf(employeeNo)).toMatchObject({ 상태: '차단', 권한_id: '3', sub: '', 삭제시각: '' })
            }
            expect(accountOf('00123').이메일).toBe('new@example.com')
            expect(messages('INFO')).toEqual(['추가', '추가'])
        })

        it('값이 다르면 수정하고 바뀐 열 이름만 로그에 남긴다', () => {
            syncWith([person('1')])
            const before = employeeOf('1')

            const counts = syncWith([person('1', { 팀: '새 팀', 직책: '새 직책' })])

            expect(counts).toEqual({ ...NONE, updated: 1 })
            expect(employeeOf('1')).toMatchObject({ 직원_id: before.직원_id, 팀: '새 팀', 직책: '새 직책' })
            expect(employeeOf('1').수정시각).not.toBe(before.수정시각)
            expect(messages('INFO', '1')).toEqual(['수정: 팀, 직책'])
        })

        it('같은 RAW로 두 번 실행하면 두 번째는 0건이고 두 탭에 쓰지 않는다', () => {
            setRoster([person('1'), person('2')], ['2'])
            sync()
            const before = snapshot()
            const spies = [employeeSheet, accountSheet].flatMap((sheet) =>
                (['insert', 'insertAll', 'update', 'updateAll', 'append', 'updateRow'] as const).map((method) => vi.spyOn(sheet, method)))

            expect(sync()).toEqual(NONE)
            spies.forEach((spy) => expect(spy).not.toHaveBeenCalled())
            expect(snapshot()).toEqual(before)
            expect(messages('WARN', '2')).toEqual([WARNING])
        })

        it.each([
            [['1'], '삭제: 퇴사자명부에 있음'],
            [[], '삭제: 두 명부에 모두 없음'],
        ])('명부에서 빠지면(퇴사자명부 %j) 직원과 계정을 삭제하고 차단한다', (retired, message) => {
            syncWith([person('1')])
            patchAccount('1', { 상태: '활성' })

            const counts = syncWith([], retired)

            expect(counts).toEqual({ ...NONE, deleted: 1 })
            expect(employeeOf('1').삭제시각).not.toBe('')
            expect(accountOf('1').상태).toBe('차단')
            expect(accountOf('1').삭제시각).not.toBe('')
            expect(messages('INFO', '1')).toEqual([message])
        })

        it('퇴사자명부에만 있는 사람은 추가하지 않고, 사번 없는 행은 행 번호만 남긴다', () => {
            const counts = syncWith([], ['9', ''])

            expect(counts).toEqual(NONE)
            expect(employeesOf('9')).toEqual([])
            expect(messages('WARN')).toEqual(['퇴사자명부 3행: 사번이 없습니다'])
        })

        it('돌아오면 같은 행이 복구되고 차단되며, 권한과 sub는 그대로다', () => {
            syncWith([person('1')])
            patchAccount('1', { 상태: '활성', 권한_id: '4', sub: 'sub-1' })
            const [employee, account] = [employeeOf('1'), accountOf('1')]
            syncWith([])

            const counts = syncWith([person('1', { 팀: '새 팀', 메일: 'changed@example.com' })])

            expect(counts).toEqual({ ...NONE, restored: 1 })
            expect(employeesOf('1')).toHaveLength(1)
            expect(employeeOf('1')).toMatchObject({ 직원_id: employee.직원_id, 팀: '새 팀', 삭제시각: '' })
            expect(accountsOf('1')).toHaveLength(1)
            expect(accountOf('1')).toMatchObject({
                계정_id: account.계정_id, 상태: '차단', 권한_id: '4', sub: 'sub-1', 이메일: 'changed@example.com', 삭제시각: '',
            })
            expect(messages('INFO', '1')).toEqual(['복구'])
        })

        it('삭제된 행이 여러 개면 번호가 가장 큰 직원과 계정을 복구한다', () => {
            syncWith([person('1')])
            syncWith([])
            const [employee, account] = [employeeOf('1'), accountOf('1')]
            const larger = employeeSheet.insert(EMPLOYEE_COLUMNS.employee_id, { ...employee })
            accountSheet.insert(ACCOUNT_COLUMNS.account_id, { ...account, 직원_id: larger.직원_id })
            accountSheet.insert(ACCOUNT_COLUMNS.account_id, { ...account, 직원_id: larger.직원_id })
            const ids = accountsOf('1').map((record) => record.계정_id)

            expect(syncWith([person('1')])).toEqual({ ...NONE, restored: 1 })

            expect(employeesOf('1').map((record) => record.삭제시각 === '')).toEqual([false, true])
            expect(accountsOf('1').filter((record) => record.삭제시각 === '').map((record) => record.계정_id)).toEqual([ids.at(-1)])
        })

        it('명부에 없는 사번에 유효한 직원 행이 여럿이면 직원과 계정을 모두 삭제하고 1건으로 센다', () => {
            syncWith([person('1')])
            const second = employeeSheet.insert(EMPLOYEE_COLUMNS.employee_id, { ...employeeOf('1') })
            accountSheet.insert(ACCOUNT_COLUMNS.account_id, { ...accountOf('1'), 직원_id: second.직원_id, 이메일: 'second@example.com' })

            expect(syncWith([])).toEqual({ ...NONE, deleted: 1 })

            expect(employeesOf('1').map((record) => record.삭제시각 === '')).toEqual([false, false])
            expect(accountsOf('1').map((record) => [record.상태, record.삭제시각 === ''])).toEqual([['차단', false], ['차단', false]])
        })

        it.each([
            ['메일', { 이메일: 'u1@example.com' }, '메일이 다른 사람의 메일과 겹칩니다'],
            ['sub', { sub: 'sub-1' }, '복구할 계정의 sub를 다른 계정이 쓰고 있습니다'],
        ] as [string, SheetRecord, string][])('복구할 계정의 %s가 다른 유효한 계정과 겹치면 둘 다 복구하지 않는다', (_name, values, reason) => {
            syncWith([person('1'), person('2')])
            patchAccount('1', { sub: 'sub-1' })
            syncWith([person('2')])
            patchAccount('2', values)
            const before = snapshot()

            const counts = syncWith([person('1'), person('2', { 메일: values.이메일 ?? 'u2@example.com' })])

            expect(counts.restored).toBe(0)
            expect(employeeOf('1')).toEqual(before.employees.find((record) => record.사번 === '1'))
            expect(accountOf('1').삭제시각).not.toBe('')
            expect(messages('WARN', '1')).toEqual([`인사 명부 3행: ${reason}`])
        })

        it('새 사번에 같은 메일로 재입사하면, 예전 사번을 삭제하는 실행에서 추가된다', () => {
            syncWith([person('1')])

            const counts = syncWith([person('2', { 메일: 'u1@example.com' })], ['1'])

            expect(counts).toEqual({ ...NONE, inserted: 1, deleted: 1 })
            expect(accountOf('1').삭제시각).not.toBe('')
            expect(accountOf('2')).toMatchObject({ 이메일: 'u1@example.com', 삭제시각: '' })
        })

        it('삭제된 예전 계정의 메일은 겹침으로 보지 않고, 둘 다 돌아오면 둘 다 건너뛴다', () => {
            syncWith([person('1')])
            syncWith([person('2', { 메일: 'u1@example.com' })])

            expect(syncWith([person('2', { 메일: 'u1@example.com' })])).toEqual(NONE)
            expect(syncWith([person('1'), person('2', { 메일: 'u1@example.com' })])).toEqual({ ...NONE, skipped: 2 })
        })

        it('두 명부에 모두 있으면 삭제하지 않고 경고를 적고, 겹침이 풀리면 비운다', () => {
            syncWith([person('1')])
            const before = employeeOf('1')

            expect(syncWith([person('1')], ['1', '1'])).toEqual({ ...NONE, updated: 1 })
            const warned = employeeOf('1')
            expect(warned).toMatchObject({ 동기화_경고: WARNING, 삭제시각: '' })
            expect(warned.수정시각).not.toBe(before.수정시각)
            expect(messages('WARN')).toEqual([WARNING])

            expect(sync()).toEqual(NONE)
            expect(messages('WARN')).toEqual([WARNING])

            expect(syncWith([person('1')])).toEqual({ ...NONE, updated: 1 })
            expect(employeeOf('1').동기화_경고).toBe('')
            expect(employeeOf('1').수정시각).not.toBe(warned.수정시각)
        })

        it('두 명부에 모두 있어도 명부의 바뀐 값을 반영한다', () => {
            syncWith([person('1')])

            expect(syncWith([person('1', { 팀: '새 팀', 메일: 'changed@example.com' })], ['1'])).toEqual({ ...NONE, updated: 1 })

            expect(employeeOf('1')).toMatchObject({ 팀: '새 팀', 동기화_경고: WARNING, 삭제시각: '' })
            expect(accountOf('1')).toMatchObject({ 이메일: 'changed@example.com', 삭제시각: '' })
            expect(messages('WARN', '1')).toEqual([WARNING])
        })

        it('두 명부에 모두 있는 새 직원은 경고와 함께 추가하고, 삭제할 때는 경고를 비운다', () => {
            expect(syncWith([person('1')], ['1'])).toEqual({ ...NONE, inserted: 1 })
            expect(employeeOf('1').동기화_경고).toBe(WARNING)

            syncWith([], ['1'])

            expect(employeeOf('1')).toMatchObject({ 동기화_경고: '' })
        })

        it('관리자가 바꾼 상태와 권한, 저장된 sub는 다시 동기화해도 그대로다', () => {
            syncWith([person('1')])
            patchAccount('1', { 상태: '활성', 권한_id: '2', sub: 'sub-1' })

            syncWith([person('1', { 팀: '새 팀' })])

            expect(accountOf('1')).toMatchObject({ 상태: '활성', 권한_id: '2', sub: 'sub-1' })
        })

        it('메일이 바뀌면 sub가 있는 계정도 메일만 바꾸고, 로그에는 열 이름만 남긴다', () => {
            syncWith([person('1')])
            patchAccount('1', { 상태: '활성', sub: 'sub-1' })

            expect(syncWith([person('1', { 메일: 'changed@example.com' })])).toEqual({ ...NONE, updated: 1 })
            expect(accountOf('1')).toMatchObject({ 이메일: 'changed@example.com', 상태: '활성', sub: 'sub-1' })
            expect(messages('INFO', '1')).toEqual(['수정: 이메일'])
        })

        it.each(['', '잘못된 메일'])('있는 직원의 메일이 %j면 저장된 메일을 두고 다른 값은 반영한다', (email) => {
            syncWith([person('1')])

            expect(syncWith([person('1', { 메일: email, 팀: '새 팀' })])).toEqual({ ...NONE, updated: 1 })
            expect(employeeOf('1').팀).toBe('새 팀')
            expect(accountOf('1').이메일).toBe('u1@example.com')
            expect(messages('WARN', '1')).toEqual(['인사 명부 3행: 메일이 없거나 형식이 잘못돼 저장된 메일을 그대로 둡니다'])
        })

        it('저장된 메일을 두는 직원은 그 메일이 다른 행과 겹치면 건너뛴다', () => {
            syncWith([person('1')])

            const counts = syncWith([person('1', { 메일: '', 팀: '새 팀' }), person('2', { 메일: 'u1@example.com' })])

            expect(counts).toEqual({ ...NONE, skipped: 2 })
            expect(employeeOf('1').팀).toBe('팀')
        })

        it('계정이 없는 직원에게는 차단 계정을 만든다', () => {
            syncWith([person('1')])
            accountSheet.delete(ACCOUNT_COLUMNS.account_id, [accountOf('1').계정_id])

            expect(sync()).toEqual({ ...NONE, updated: 1 })
            expect(accountOf('1')).toMatchObject({ 상태: '차단', 삭제시각: '' })
            expect(messages('INFO', '1')).toEqual(['수정: 계정 추가'])
        })

        it('삭제된 계정만 있으면 새로 만들지 않고 번호가 가장 큰 것을 복구한다', () => {
            syncWith([person('1')])
            patchAccount('1', { 상태: '활성', 삭제시각: '2026-01-01T00:00:00+09:00' })
            accountSheet.insert(ACCOUNT_COLUMNS.account_id, { ...accountOf('1') })

            expect(sync()).toEqual({ ...NONE, updated: 1 })
            expect(accountsOf('1').map((record) => [record.상태, record.삭제시각 === ''])).toEqual([['활성', false], ['차단', true]])
        })

        it('중간에 끊겨 직원만 추가·삭제·복구된 상태를 다음 실행이 맞춘다', () => {
            const save = vi.spyOn(container.cradle.accountService, 'syncAll').mockImplementationOnce(() => { throw new Error('끊김') })
            setRoster([person('1')])
            expect(sync).toThrow('끊김')
            expect(accountsOf('1')).toEqual([])
            expect(sync()).toEqual({ ...NONE, updated: 1 })
            expect(accountOf('1')).toMatchObject({ 상태: '차단', 삭제시각: '' })

            patchAccount('1', { 상태: '활성' })
            save.mockImplementationOnce(() => { throw new Error('끊김') })
            setRoster([])
            expect(sync).toThrow('끊김')
            expect(accountOf('1').삭제시각).toBe('')
            expect(sync()).toEqual({ ...NONE, updated: 1 })
            expect(accountOf('1').상태).toBe('차단')
            expect(accountOf('1').삭제시각).not.toBe('')

            save.mockImplementationOnce(() => { throw new Error('끊김') })
            setRoster([person('1')])
            expect(sync).toThrow('끊김')
            expect(employeeOf('1').삭제시각).toBe('')
            expect(sync()).toEqual({ ...NONE, updated: 1 })
            expect(accountsOf('1')).toHaveLength(1)
            expect(accountOf('1')).toMatchObject({ 상태: '차단', 삭제시각: '' })
        })

        it.each([[[]], [['A']]])('본인이 명부에 없으면(퇴사자명부 %j) 삭제·차단하지 않고 경고를 비운다', (retired) => {
            patchEmployee('A', { 동기화_경고: WARNING })
            setRoster([], retired, { withAdmin: false })

            expect(sync()).toEqual({ ...NONE, updated: 1 })
            expect(employeeOf('A')).toMatchObject({ 삭제시각: '', 동기화_경고: '' })
            expect(accountOf('A')).toMatchObject({ 상태: '활성', 삭제시각: '' })
            expect(messages('WARN', 'A')).toEqual(['인사 명부에 없지만 실행한 관리자 본인이라 삭제하거나 차단하지 않습니다'])
        })

        it('다른 관리자는 명부에 없으면 삭제되고 차단된다', () => {
            syncWith([person('1')])
            patchAccount('1', { 상태: '활성', 권한_id: '1' })

            syncWith([])

            expect(accountOf('1')).toMatchObject({ 상태: '차단', 권한_id: '1' })
            expect(accountOf('1').삭제시각).not.toBe('')
        })

        it('본인의 직원을 복구할 때 본인의 계정은 차단하지 않는다', () => {
            patchEmployee('A', { 삭제시각: '2026-01-01T00:00:00+09:00' })

            expect(sync).toThrow()
            setRoster([])
            expect(sync()).toEqual({ ...NONE, restored: 1 })
            expect(accountOf('A')).toMatchObject({ 상태: '활성', 삭제시각: '' })
        })

        it('임의 사용자와 그 계정은 바뀌지 않는다', () => {
            const { accountService } = container.cradle
            accountService.createCustomUser({
                name: '외부', email: 'guest@example.com', role_id: 2, corporation: '', team: '', part: '', requester_id: adminId,
            })
            const custom = () => [records(employeeSheet).filter((record) => record.사번 === ''), accountsOf('')]
            const before = custom()

            syncWith([person('1', { 메일: 'guest@example.com' })])
            syncWith([])

            expect(custom()).toEqual(before)
        })

        it('RAW의 열 순서가 달라도 결과가 같다', () => {
            setRoster([person('1')])
            const tab = (container.cradle.rawSheetClient as FakeRawSheetClient).tabs.get('RAW_EMPLOYEE_SHEET')!
            tab.headers.reverse()

            expect(sync()).toEqual({ ...NONE, inserted: 1 })
            expect(employeeOf('1')).toMatchObject({ 성명: '직원1', 팀: '팀', 입사일: '2020-01-02' })
        })

        it('명부에 직원이 없으면 본인을 뺀 직원이 모두 삭제된다', () => {
            syncWith([person('1'), person('2')])
            setRoster([], [], { withAdmin: false })

            expect(sync()).toEqual({ ...NONE, deleted: 2 })
            expect(employeeOf('A').삭제시각).toBe('')
        })
    })

    describe('건너뛰기와 중복', () => {
        const duplicates = [person('1', { 팀: '겸직', 메일: '' }), person('1', { 팀: '본직' }), person('1', { 팀: '겸직2', 메일: '' })]

        it.each([['그대로', duplicates], ['뒤집어', [...duplicates].reverse()]])('메일이 있는 행 하나만 쓰고 나머지는 중복이다 (%s)', (_name, rows) => {
            expect(syncWith(rows)).toEqual({ ...NONE, inserted: 1, duplicated: 2 })
            expect(employeeOf('1').팀).toBe('본직')
            expect(messages('WARN')).toEqual([])
        })

        it.each([
            ['없으면', ''],
            ['둘이면', 'other@example.com'],
        ])('같은 사번에 메일이 있는 행이 %s 모두 건너뛰고 기존 직원은 그대로다', (_name, email) => {
            syncWith([person('1')])
            const before = snapshot()

            const counts = syncWith([person('1', { 메일: email, 팀: 'x' }), person('1', { 메일: email, 팀: 'y' })], ['1'])

            expect(counts).toEqual({ ...NONE, skipped: 2 })
            expect(snapshot()).toEqual(before)
            expect(messages('WARN', '1')).toHaveLength(3)
        })

        it('같은 사번에 서로 다른 메일이 둘이면 모두 건너뛴다', () => {
            syncWith([person('1')])
            const before = snapshot()

            const counts = syncWith([person('1', { 메일: 'first@example.com' }), person('1', { 메일: 'second@example.com' })])

            expect(counts).toEqual({ ...NONE, skipped: 2 })
            expect(snapshot()).toEqual(before)
        })

        it.each([
            [person('', { 성명: '누구' }), '인사 명부 3행: 사번이 없습니다 (성명: 누구, 법인명: 가짜법인)'],
            [person('5', { 성명: '' }), '인사 명부 3행: 성명이 없습니다'],
            [person('5', { 메일: '' }), '인사 명부 3행: 메일이 없거나 형식이 잘못됐습니다'],
            [person('5', { 메일: 'wrong' }), '인사 명부 3행: 메일이 없거나 형식이 잘못됐습니다'],
            [person('5', { 메일: 'ADMIN@example.com' }), '인사 명부 3행: 메일이 다른 사람의 메일과 겹칩니다'],
        ])('잘못된 새 행은 건너뛰고 WARN을 남긴다 (%#)', (row, warning) => {
            const before = snapshot()
            const counts = syncWith([row])

            expect(counts.inserted).toBe(0)
            expect(counts.skipped).toBeGreaterThanOrEqual(1)
            expect(messages('WARN')).toContain(warning)
            expect(snapshot().employees.filter((record) => record.사번 !== 'A')).toEqual(before.employees.filter((record) => record.사번 !== 'A'))
        })

        it('예전 사번의 삭제가 건너뛰어지면 그 메일을 쓰는 새 직원도 건너뛰고, 행 순서와 상관없다', () => {
            syncWith([person('1')])
            // 번호가 잘못된 행 때문에 사번 1은 삭제하지 못하고, 계정이 그대로 남는다
            employeeSheet.append({ ...employeeOf('1'), 직원_id: 'x' })
            const rows = [person('2', { 메일: 'u1@example.com' }), person('3')]

            expect(syncWith(rows)).toEqual({ ...NONE, inserted: 1, skipped: 1 })
            expect(employeesOf('2')).toEqual([])
            expect(accountOf('1').삭제시각).toBe('')
        })

        it('명부의 행 순서를 섞어도 건수와 시트의 결과가 같다', () => {
            const people = [
                person('1', { 메일: 'u2@example.com' }), person('2', { 메일: 'new@example.com' }), person('3', { 메일: 'same@example.com' }),
                person('4', { 메일: 'same@example.com' }), person('5'), person('5', { 메일: '' }), person('6', { 메일: 'u7@example.com' }),
            ]
            const run = (rows: SheetRecord[]) => {
                container = createTestContainer()
                ;({ employeeSheet, accountSheet } = container.cradle)
                const { employee_id } = container.cradle.employeeService.create({
                    employee_no: 'A', name: '관리자', corporation: '', team: '', part: '', joined_on: '',
                    english_nickname: '', position: '', job: '', category: '',
                })
                adminId = container.cradle.accountService.create({ employee_id, email: 'admin@example.com', role_id: 1 }).account_id
                syncWith([person('1'), person('2'), person('7')])
                const counts = syncWith(rows)
                const result = employeesOfAll().map((employee) => [
                    employee.사번, employee.삭제시각 === '', accountOf(employee.사번)?.이메일, accountOf(employee.사번)?.삭제시각 === '',
                ]).sort()
                return { counts, result }
            }
            const employeesOfAll = () => records(employeeSheet)

            expect(run([...people].reverse())).toEqual(run(people))
        })

        it('본인의 사번에 다른 유효한 직원 행이 있고 본인의 직원 행이 삭제됐으면, 계정이 둘이 되지 않게 건너뛴다', () => {
            employeeSheet.insert(EMPLOYEE_COLUMNS.employee_id, { ...employeeOf('A') })
            patchEmployee('A', { 삭제시각: '2026-01-01' })
            setRoster([])
            const before = snapshot()

            expect(sync()).toEqual({ ...NONE, skipped: 1 })
            expect(snapshot()).toEqual(before)
        })

        it('본인의 계정이 같은 사번의 다른 직원 행에 연결돼 있으면 WARN을 남기고 계정을 더 만들지 않는다', () => {
            employeeSheet.insert(EMPLOYEE_COLUMNS.employee_id, { ...employeeOf('A') })
            patchEmployee('A', { 삭제시각: '2026-01-01' })
            setRoster([])
            const before = records(accountSheet)

            expect(sync()).toEqual({ ...NONE, skipped: 1 })

            expect(records(accountSheet)).toEqual(before)
            expect(messages('WARN', 'A')).toEqual(['인사 명부 2행: 실행한 관리자 본인의 계정이 다른 직원 행에 연결돼 있습니다'])
        })

        it('삭제되지 않은 직원이나 계정이 둘 이상이면 건너뛴다', () => {
            syncWith([person('1'), person('2')])
            employeeSheet.insert(EMPLOYEE_COLUMNS.employee_id, { ...employeeOf('1') })
            accountSheet.insert(ACCOUNT_COLUMNS.account_id, { ...accountOf('2'), 이메일: 'second@example.com' })

            expect(syncWith([person('1', { 팀: 'x' }), person('2', { 팀: 'x' })])).toEqual({ ...NONE, skipped: 2 })
            expect(messages('WARN', '1')).toEqual(['인사 명부 3행: 삭제되지 않은 직원이 둘 이상입니다'])
            expect(messages('WARN', '2')).toEqual(['인사 명부 4행: 삭제되지 않은 계정이 둘 이상입니다'])
        })

        it('번호가 겹치는 행이 있으면 다른 행을 덮어쓰지 않게 건너뛴다', () => {
            syncWith([person('1')])
            employeeSheet.append({ ...employeeOf('1'), 사번: '7' })

            expect(syncWith([person('1', { 팀: 'x' }), person('7')])).toEqual({ ...NONE, skipped: 2 })
        })

        it('직원_id가 `02`와 `2`로 겹치면 WARN을 남기고 겹친 행을 모두 그대로 둔다', () => {
            syncWith([person('1')])
            const employee = employeeOf('1')
            employeeSheet.append({ ...employee, 직원_id: `0${employee.직원_id}`, 사번: '7' })
            const before = snapshot()

            expect(syncWith([person('1', { 팀: 'x' }), person('7', { 팀: 'x' })])).toEqual({ ...NONE, skipped: 2 })

            expect(snapshot()).toEqual(before)
            expect(messages('WARN', '1')).toEqual(['인사 명부 3행: 직원_id나 계정_id가 겹치는 행이 있습니다'])
            expect(messages('WARN', '7')).toEqual(['인사 명부 4행: 직원_id나 계정_id가 겹치는 행이 있습니다'])
        })

        it('직원 탭의 번호가 잘못된 행은 같은 사번만 건너뛰고 새 직원을 만들지 않는다', () => {
            syncWith([person('1')])
            employeeSheet.append({ ...employeeOf('1'), 직원_id: '', 사번: '5', 삭제시각: '2026-01-01' })

            const counts = syncWith([person('1', { 팀: 'x' }), person('5'), person('6')])

            expect(counts).toEqual({ ...NONE, inserted: 1, updated: 1, skipped: 1 })
            expect(employeesOf('5')).toHaveLength(1)
            expect(messages('WARN')).toContain("'직원' 탭 4행: 직원_id 값이 숫자가 아닙니다")
        })

        it.each([
            ['계정_id', { 계정_id: '' }],
            ['권한_id', { 권한_id: 'x' }],
        ])('계정 탭의 %s가 잘못된 행의 직원은 건너뛰고 계정을 더 만들지 않는다', (column, values) => {
            syncWith([person('1'), person('2')])
            const account = accountOf('1')
            accountSheet.update(ACCOUNT_COLUMNS.account_id, { ...account, ...(column === '권한_id' && values) })
            if (column === '계정_id') {
                accountSheet.delete(ACCOUNT_COLUMNS.account_id, [account.계정_id])
                accountSheet.append({ ...account, ...values })
            }

            const counts = syncWith([person('1', { 팀: 'x' }), person('2', { 팀: 'x' })])

            expect(counts).toEqual({ ...NONE, updated: 1, skipped: 1 })
            expect(records(accountSheet)).toHaveLength(3)
            expect(employeeOf('1').팀).toBe('팀')
            expect(messages('WARN').join()).toContain(`${column} 값이 숫자가 아닙니다`)
        })

        it('계정 탭의 번호가 잘못된 행은 행 위치를 WARN으로 남긴다', () => {
            syncWith([person('1')])
            // 관리자(2행), 사번 1(3행) 다음의 4행
            accountSheet.append({ ...accountOf('1'), 계정_id: 'x' })

            syncWith([person('1')])

            expect(messages('WARN')).toContain("'직원_계정' 탭 4행: 계정_id 값이 숫자가 아닙니다")
        })

        it('직원_id를 읽을 수 없는 계정 행은 메일이 같은 직원과 계정 없는 기존 직원을 건너뛴다', () => {
            syncWith([person('1'), person('2'), person('3')])
            accountSheet.delete(ACCOUNT_COLUMNS.account_id, [accountOf('2').계정_id])
            accountSheet.append({ ...accountOf('1'), 계정_id: '90', 직원_id: '' })

            const counts = syncWith([person('1', { 팀: 'x' }), person('2', { 팀: 'x' }), person('3', { 팀: 'x' }), person('4')])

            expect(counts).toEqual({ ...NONE, inserted: 1, updated: 1, skipped: 2 })
            expect(accountsOf('2')).toEqual([])
        })

        it.each([
            ['권한_id', { 권한_id: 'x' }],
            ['직원_id', { 직원_id: 'x' }],
        ])('%s만 잘못된 행과 계정_id가 같은 직원은 건너뛰어 그 행을 덮어쓰지 않는다', (_column, values) => {
            syncWith([person('1'), person('2')])
            const [broken, other] = [accountOf('1'), accountOf('2')]
            // 사번 1의 잘못된 행이 위에 있고, 그 아래 사번 2의 계정이 같은 계정_id를 쓴다
            accountSheet.update(ACCOUNT_COLUMNS.account_id, { ...broken, ...values })
            accountSheet.delete(ACCOUNT_COLUMNS.account_id, [other.계정_id])
            accountSheet.append({ ...other, 계정_id: broken.계정_id })
            const before = records(accountSheet)

            const counts = syncWith([person('1'), person('2', { 메일: 'changed@example.com' }), person('3')])

            expect(counts).toMatchObject({ inserted: 1, updated: 0 })
            expect(records(accountSheet).slice(0, before.length)).toEqual(before)
            expect(messages('WARN', '2')).toEqual(['인사 명부 4행: 직원_id나 계정_id가 겹치는 행이 있습니다'])
        })

        it.each(['0', '.0'])('번호가 %j를 붙여 적혀 있어도 같은 번호로 보고 저장한다', (style) => {
            syncWith([person('1')])
            const written = (num: string) => (style === '0' ? `0${num}` : `${num}.0`)
            const [employee, account] = [employeeOf('1'), accountOf('1')]
            const replace = (sheet: SheetClient, column: string, record: SheetRecord) => {
                sheet.delete(column, [record[column]])
                sheet.append({ ...record, [column]: written(record[column]) })
            }
            replace(employeeSheet, EMPLOYEE_COLUMNS.employee_id, employee)
            replace(accountSheet, ACCOUNT_COLUMNS.account_id, account)

            const counts = syncWith([person('1', { 팀: '새 팀', 메일: 'changed@example.com' }), person('2')])

            expect(counts).toEqual({ ...NONE, inserted: 1, updated: 1 })
            expect(employeeOf('1').팀).toBe('새 팀')
            expect(accountOf('1').이메일).toBe('changed@example.com')
            expect(records(accountSheet)).toHaveLength(3)
        })

        it('번호를 다르게 적은 두 행은 같은 번호라 건너뛴다', () => {
            syncWith([person('1')])
            const employee = employeeOf('1')
            employeeSheet.append({ ...employee, 직원_id: `0${employee.직원_id}`, 사번: '7' })

            expect(syncWith([person('1', { 팀: 'x' }), person('7')])).toEqual({ ...NONE, skipped: 2 })
        })

        it('번호가 잘못된 행이 있어도 새 번호가 읽을 수 있는 번호와 겹치지 않는다', () => {
            employeeSheet.append({ ...employeeOf('A'), 직원_id: '40', 사번: '' })
            employeeSheet.append({ ...employeeOf('A'), 직원_id: 'x', 사번: '' })

            syncWith([person('1')])

            expect(employeeOf('1').직원_id).toBe('41')
        })
    })

    describe('메일 맞바꿈', () => {
        const DUPLICATE = '메일이 다른 사람의 메일과 겹칩니다'
        const mail = (name: string) => `${name}@example.com`
        const withMail = (employeeNo: string, name: string, overrides: SheetRecord = {}) =>
            person(employeeNo, { 메일: mail(name), ...overrides })
        const emails = (...employeeNos: string[]) => employeeNos.map((employeeNo) => accountOf(employeeNo).이메일)
        const loginValues = (employeeNo: string) => {
            const { sub, 상태, 권한_id } = accountOf(employeeNo)
            return { sub, 상태, 권한_id }
        }

        it('두 직원의 메일이 맞바뀌면 한 번에 반영하고, sub·상태·권한은 각자 그대로다', () => {
            syncWith([person('1'), person('2')])
            patchAccount('1', { sub: 'sub-1', 상태: '활성', 권한_id: '2' })
            patchAccount('2', { sub: 'sub-2' })
            const before = ['1', '2'].map(loginValues)

            const counts = syncWith([withMail('1', 'u2', { 팀: '새 팀' }), withMail('2', 'u1')])

            expect(counts).toEqual({ ...NONE, updated: 2 })
            expect(emails('1', '2')).toEqual([mail('u2'), mail('u1')])
            expect(['1', '2'].map(loginValues)).toEqual(before)
            expect(employeeOf('1').팀).toBe('새 팀')
            expect(messages('WARN')).toEqual([])
            expect(sync()).toEqual(NONE)
        })

        it('셋이 메일을 돌려 바꾸면 명부 순서와 상관없이 한 번에 반영한다', () => {
            syncWith([person('1'), person('2'), person('3')])

            const counts = syncWith([withMail('3', 'u1'), withMail('1', 'u2'), withMail('2', 'u3')])

            expect(counts).toEqual({ ...NONE, updated: 3 })
            expect(emails('1', '2', '3')).toEqual([mail('u2'), mail('u3'), mail('u1')])
            expect(sync()).toEqual(NONE)
        })

        it('다른 직원의 예전 메일을 받고 그 직원이 새 메일로 바뀌면 한 번에 반영한다', () => {
            syncWith([person('1'), person('2')])

            expect(syncWith([withMail('1', 'u2'), withMail('2', 'new')])).toEqual({ ...NONE, updated: 2 })
            expect(emails('1', '2')).toEqual([mail('u2'), mail('new')])
            expect(sync()).toEqual(NONE)
        })

        it('다른 직원의 예전 메일을 받고 그 직원이 새 메일로 바뀌어도 sub·상태·권한은 각자 그대로다', () => {
            syncWith([person('1'), person('2')])
            patchAccount('1', { sub: 'sub-1', 상태: '활성', 권한_id: '2' })
            patchAccount('2', { sub: 'sub-2', 권한_id: '4' })
            const before = ['1', '2'].map(loginValues)

            expect(syncWith([withMail('1', 'u2'), withMail('2', 'new')])).toEqual({ ...NONE, updated: 2 })

            expect(emails('1', '2')).toEqual([mail('u2'), mail('new')])
            expect(['1', '2'].map(loginValues)).toEqual(before)
        })

        it.each([
            ['성명이 없음', { 성명: '' }, '성명이 없습니다'],
            ['임의 사용자의 메일을 받음', { 메일: 'guest@example.com' }, '임의 사용자의 메일과 겹칩니다 (같은 사번의 직원이 있음)'],
        ] as [string, SheetRecord, string][])('메일을 내줄 직원이 건너뛰어지면(%s) 받을 직원도 그대로다', (_name, values, reason) => {
            syncWith([person('1'), person('2'), person('3')])
            container.cradle.accountService.createCustomUser({
                name: '외부', email: 'guest@example.com', role_id: 2, corporation: '', team: '', part: '', requester_id: adminId,
            })
            const before = snapshot()

            // 3은 1의 메일을, 1은 2의 메일을 받고 2가 건너뛰어진다
            const counts = syncWith([withMail('1', 'u2'), withMail('2', 'u3', values), withMail('3', 'u1')])

            expect(counts).toEqual({ ...NONE, skipped: 3 })
            expect(snapshot()).toEqual(before)
            expect(messages('WARN', '1')).toEqual([`인사 명부 3행: ${DUPLICATE}`])
            expect(messages('WARN', '2')).toEqual([`인사 명부 4행: ${reason}`])
            expect(messages('WARN', '3')).toEqual([`인사 명부 5행: ${DUPLICATE}`])
        })

        it('새 직원은 이번에 비는 메일로 추가한다', () => {
            syncWith([person('1')])

            expect(syncWith([withMail('1', 'new'), withMail('2', 'u1')])).toEqual({ ...NONE, inserted: 1, updated: 1 })
            expect(emails('1', '2')).toEqual([mail('new'), mail('u1')])
            expect(sync()).toEqual(NONE)
        })

        it('복구할 직원은 이번에 비는 메일을 받는다', () => {
            syncWith([person('1'), person('2')])
            syncWith([person('1')])

            expect(syncWith([withMail('1', 'new'), withMail('2', 'u1')])).toEqual({ ...NONE, restored: 1, updated: 1 })
            expect(emails('1', '2')).toEqual([mail('new'), mail('u1')])
            expect(sync()).toEqual(NONE)
        })

        it('복구하면서 다른 직원과 메일을 맞바꾼다', () => {
            syncWith([person('1'), person('2')])
            syncWith([person('1')])

            expect(syncWith([withMail('1', 'u2'), withMail('2', 'u1')])).toEqual({ ...NONE, restored: 1, updated: 1 })
            expect(emails('1', '2')).toEqual([mail('u2'), mail('u1')])
        })

        /** Google에서 이 메일과 sub의 ID 토큰을 받아 로그인한다. */
        function login(email: string, sub: string): void {
            const { idTokens } = container.cradle.googleOAuthRepository as ReturnType<typeof fakeGoogleOAuth>
            idTokens.set(sub, new IdToken({
                iss: 'https://accounts.google.com', aud: 'client-id', exp: new Date('2026-12-31T00:00:00Z').getTime() / 1000,
                sub, email, email_verified: true,
            }))
            container.cradle.authService.login(sub)
        }

        it.each([
            ['메일 변경', [withMail('1', 'new'), withMail('2', 'u1')], mail('new')],
            ['새 사번으로 재입사', [withMail('2', 'u1')], mail('u1')],
        ])('%s: 계정을 바꾸고 추가하기 전에 끊기면 새 직원의 로그인은 거부되고, 다시 실행하면 차단 계정이 생긴다', (_name, roster, oldEmail) => {
            syncWith([person('1')])
            patchAccount('1', { 상태: '활성' })
            vi.spyOn(accountSheet, 'insertAll').mockImplementationOnce(() => {
                throw new Error('끊김')
            })
            setRoster(roster)
            expect(() => sync()).toThrow('끊김')

            expect(accountsOf('2')).toEqual([])
            expect(() => login(mail('u1'), 'sub-2')).toThrow(ForbiddenError)
            expect(accountOf('1')).toMatchObject({ 이메일: oldEmail, sub: '' })

            sync()

            expect(accountsOf('2')).toHaveLength(1)
            expect(accountOf('2')).toMatchObject({ 이메일: mail('u1'), 상태: '차단', sub: '', 삭제시각: '' })
            expect(sync()).toEqual(NONE)
        })

        it('계정을 바꾸기 전에 끊기면 새 계정도 만들지 않고, 다시 실행하면 명부대로 맞는다', () => {
            syncWith([person('1')])
            vi.spyOn(accountSheet, 'updateAll').mockImplementationOnce(() => {
                throw new Error('끊김')
            })
            setRoster([withMail('1', 'new'), withMail('2', 'u1')])
            expect(() => sync()).toThrow('끊김')
            expect(accountsOf('2')).toEqual([])

            sync()

            expect(emails('1', '2')).toEqual([mail('new'), mail('u1')])
            expect(sync()).toEqual(NONE)
        })

        it('로그인한 적 없는 두 직원의 메일이 맞바뀌면 각자 새 메일로 자기 계정에 연결된다', () => {
            syncWith([person('1'), person('2')])
            patchAccount('1', { 상태: '활성' })
            patchAccount('2', { 상태: '활성' })
            syncWith([withMail('1', 'u2'), withMail('2', 'u1')])

            login(mail('u2'), 'sub-1')
            login(mail('u1'), 'sub-2')

            expect([accountOf('1').sub, accountOf('2').sub]).toEqual(['sub-1', 'sub-2'])
        })
    })

    describe('임의 사용자 채우기', () => {
        const GUEST = 'guest@example.com'

        /** 이메일로 초대하면서 등록한 모양(성명 없음)의 임의 사용자를 만들고 초대한다. */
        function createInvited({ name = '', status = '활성' } = {}) {
            const { cradle } = container
            const { employee_id } = cradle.employeeService.create({
                employee_no: '', name, corporation: '', team: '', part: '', joined_on: '', english_nickname: '',
                position: '', job: '', category: '',
            })
            const { account_id } = cradle.accountService.create({ employee_id, email: GUEST, role_id: 3 })
            accountSheet.update(ACCOUNT_COLUMNS.account_id, { 계정_id: String(account_id), 상태: status, sub: 'sub-guest' })
            insertInvitation(cradle, 'P-1', employee_id)
            const rows = () => ({
                employee: records(employeeSheet).find((record) => record.직원_id === String(employee_id))!,
                account: records(accountSheet).find((record) => record.계정_id === String(account_id))!,
                invitations: records(cradle.invitationSheet),
            })
            return { employee_id, rows }
        }

        it.each(['활성', '차단'])('명부에 같은 메일이 있으면 그 직원 행을 채우고, 계정(%s)과 초대는 그대로다', (status) => {
            const guest = createInvited({ status })
            const before = guest.rows()
            const counts = [records(employeeSheet).length, records(accountSheet).length]

            expect(syncWith([person('1', { 메일: ' Guest@Example.com ' })])).toEqual({ ...NONE, updated: 1 })

            expect([records(employeeSheet).length, records(accountSheet).length]).toEqual(counts)
            expect(guest.rows().employee).toMatchObject({
                직원_id: String(guest.employee_id), 사번: '1', 성명: '직원1', 팀: '팀', 법인명: '가짜법인', 영어닉네임: 'Nick1',
                파트: '파트', 직책: '직책', 직무: '직무', 구분: '구분', 입사일: '2020-01-02', 삭제시각: '',
            })
            expect(guest.rows().account).toEqual(before.account)
            expect(guest.rows().invitations).toEqual(before.invitations)
            expect(messages('INFO', '1')).toEqual([
                '수정: 임의 사용자를 직원으로 연결, 성명, 법인명, 영어닉네임, 팀, 파트, 직책, 직무, 구분, 입사일',
            ])
            expect(JSON.stringify(logs)).not.toContain('@')
            expect(JSON.stringify(logs)).not.toContain('직원1')

            const filled = snapshot()
            expect(sync()).toEqual(NONE)
            expect(snapshot()).toEqual(filled)
        })

        it('명부 값이 성명 말고 모두 비어도 사번을 채우고 1건으로 센다', () => {
            const guest = createInvited({ name: '직원1' })
            const empty = { 법인명: '', 영어닉네임: '', 팀: '', 파트: '', 직책: '', 직무: '', 구분: '', 그룹입사일: '' }

            expect(syncWith([person('1', { ...empty, 메일: GUEST })])).toEqual({ ...NONE, updated: 1 })

            expect(guest.rows().employee).toMatchObject({ 사번: '1', 성명: '직원1' })
            expect(messages('INFO', '1')).toEqual(['수정: 임의 사용자를 직원으로 연결'])
        })

        it('삭제된 임의 사용자는 채우지 않고 새 직원과 차단 계정을 만든다', () => {
            const guest = createInvited()
            const { account_id } = container.cradle.accountService.findByEmail(GUEST)!
            container.cradle.accountService.softDeleteCustomUser({ account_id, requester_id: adminId })
            const before = guest.rows()

            expect(syncWith([person('1', { 메일: GUEST })])).toEqual({ ...NONE, inserted: 1 })

            expect(guest.rows()).toEqual(before)
            expect(accountOf('1')).toMatchObject({ 이메일: GUEST, 상태: '차단', 삭제시각: '' })
        })

        it('명부에 없는 메일의 임의 사용자는 그대로다', () => {
            const guest = createInvited()
            const before = guest.rows()

            expect(syncWith([person('1')])).toEqual({ ...NONE, inserted: 1 })

            expect(guest.rows()).toEqual(before)
        })

        it('채운 사람이 명부에서 빠지면 직원과 계정을 삭제하고 초대 행은 둔다', () => {
            const guest = createInvited()
            syncWith([person('1', { 메일: GUEST })])
            const { invitations } = guest.rows()

            expect(syncWith([])).toEqual({ ...NONE, deleted: 1 })

            expect(guest.rows().employee.삭제시각).not.toBe('')
            expect(guest.rows().account).toMatchObject({ 상태: '차단', 삭제시각: expect.stringContaining('2026') })
            expect(guest.rows().invitations).toEqual(invitations)
        })

        it('사전 비교의 건수가 실제 실행과 같고 아무것도 쓰지 않는다', () => {
            createInvited()
            setRoster([person('1', { 메일: GUEST })])
            const before = snapshot()

            const { pending, raw } = container.cradle.employeeSyncService.findStatus(adminId)

            expect(snapshot()).toEqual(before)
            expect(pending).toEqual({ inserted: 0, updated: 1, deleted: 0, restored: 0 })
            expect(raw).toMatchObject({ count: 2, skipped_count: 0 })
            expect(sync()).toEqual({ ...NONE, updated: 1 })
        })
    })

    describe('채울 수 없는 임의 사용자', () => {
        const REASON = '임의 사용자의 메일과 겹칩니다'
        const GUEST = 'guest@example.com'

        /** 임의 사용자를 만들고, 그 직원 행과 계정 행을 읽는 함수를 함께 반환한다. */
        function createGuest(name = '외부', role_id = 2) {
            const user = container.cradle.accountService.createCustomUser({
                name: name || '외부', email: GUEST, role_id, corporation: '', team: '', part: '', requester_id: adminId,
            })
            // 사용자 관리는 성명이 필수라, 이메일 초대로 등록한 사람처럼 만들 때는 시트에서 비운다
            if (name === '') {
                employeeSheet.update(EMPLOYEE_COLUMNS.employee_id, { 직원_id: String(user.employee.employee_id), 성명: '' })
            }
            const rows = () => ({
                employee: records(employeeSheet).find((record) => record.직원_id === String(user.employee.employee_id)),
                account: records(accountSheet).find((record) => record.계정_id === String(user.account.account_id)),
            })
            return { user, rows }
        }

        function expectSkipped(counts: SyncCountResult, employeeNo: string, why: string): void {
            expect(counts).toEqual({ ...NONE, skipped: 1 })
            expect(messages('WARN', employeeNo)).toEqual([`인사 명부 3행: ${REASON} (${why})`])
            expect(JSON.stringify(logs)).not.toContain('@')
        }

        it('성명이 다르면 새 직원을 추가하지도 채우지도 않는다. 성명을 같게 고치면 채운다', () => {
            const guest = createGuest().rows
            const before = snapshot()

            expectSkipped(syncWith([person('1', { 메일: GUEST })]), '1', '성명이 다름')
            expect(snapshot()).toEqual(before)
            expect(guest().account).toMatchObject({ 이메일: GUEST, 상태: '활성' })

            employeeSheet.update(EMPLOYEE_COLUMNS.employee_id, { ...guest().employee!, 성명: ' 직원1 ' })

            expect(sync()).toEqual({ ...NONE, updated: 1 })
            expect(guest().employee).toMatchObject({ 사번: '1', 성명: '직원1' })
        })

        it('메일이 같은 삭제된 직원은 복구하지 않는다', () => {
            syncWith([person('1')])
            syncWith([])
            const guest = createGuest().rows
            const before = snapshot()

            expectSkipped(syncWith([person('1', { 메일: GUEST })]), '1', '같은 사번의 삭제된 직원이 있음')
            expect(snapshot()).toEqual(before)
            expect(employeeOf('1').삭제시각).not.toBe('')
            expect(guest().account!.삭제시각).toBe('')
        })

        it('있는 직원의 메일이 임의 사용자의 메일로 바뀌면 다른 값까지 그대로 둔다', () => {
            syncWith([person('1')])
            const guest = createGuest().rows
            const before = snapshot()

            expectSkipped(syncWith([person('1', { 메일: GUEST, 팀: '새 팀' })]), '1', '같은 사번의 직원이 있음')
            expect(snapshot()).toEqual(before)
            expect(guest().employee).toMatchObject({ 성명: '외부', 사번: '' })
        })

        it('임의 사용자의 계정이 차단이어도 채울 수 없으면 건너뛴다', () => {
            const { user, rows } = createGuest()
            container.cradle.accountService.changeStatus({ account_id: user.account.account_id, status: 'BLOCKED', requester_id: adminId })
            const before = snapshot()

            expectSkipped(syncWith([person('1', { 메일: GUEST })]), '1', '성명이 다름')
            expect(snapshot()).toEqual(before)
            expect(rows().account).toMatchObject({ 상태: '차단', 삭제시각: '' })
        })

        it('임의 사용자가 관리자면 건너뛴다', () => {
            createGuest('직원1', 1)
            const before = snapshot()

            expectSkipped(syncWith([person('1', { 메일: GUEST })]), '1', '임의 사용자가 관리자임')
            expect(snapshot()).toEqual(before)
        })

        it('명부의 두 사번이 같은 메일을 쓰면 성명이 맞아도 건너뛴다', () => {
            createGuest('')
            const before = snapshot()

            expect(syncWith([person('1', { 메일: GUEST }), person('2', { 메일: GUEST })])).toEqual({ ...NONE, skipped: 2 })
            expect(messages('WARN')).toEqual([
                `인사 명부 3행: ${REASON} (명부의 두 사번이 같은 메일)`, `인사 명부 4행: ${REASON} (명부의 두 사번이 같은 메일)`,
            ])
            expect(snapshot()).toEqual(before)
        })

        it('임의 사용자의 유효한 계정이 둘이면 건너뛴다', () => {
            const { user } = createGuest('')
            accountSheet.append({
                ...records(accountSheet).find((record) => record.계정_id === String(user.account.account_id))!,
                계정_id: '90', 이메일: 'second@example.com',
            })
            const before = snapshot()

            expectSkipped(syncWith([person('1', { 메일: GUEST })]), '1', '유효한 계정이 둘 이상')
            expect(snapshot()).toEqual(before)
        })

        it.each([
            ['직원_id가 겹치는 행', () => employeeSheet.append({ ...records(employeeSheet).at(-1)! })],
            ['계정_id가 겹치는 행', () => accountSheet.append({ ...records(accountSheet).at(-1)!, 이메일: 'dup@example.com', 직원_id: '90' })],
            ['번호가 잘못된 계정 행', () => accountSheet.append({ ...records(accountSheet).at(-1)!, 계정_id: '잘못', 이메일: 'bad@example.com' })],
        ])('임의 사용자에게 %s이 있으면 건너뛴다', (_name, breakRows) => {
            createGuest('')
            breakRows()
            const before = snapshot()

            expectSkipped(syncWith([person('1', { 메일: GUEST })]), '1', '번호가 잘못되거나 겹치는 행이 있음')
            expect(snapshot()).toEqual(before)
        })

        it.each([
            ['같은 사번의 직원이 있음', '외부', 2, () => {
                syncWith([person('1')])
            }],
            ['같은 사번의 삭제된 직원이 있음', '외부', 2, () => {
                syncWith([person('1')])
                syncWith([])
            }],
            ['임의 사용자가 관리자임', '직원1', 1, () => {}],
            ['성명이 다름', '외부', 2, () => {}],
        ])('건너뛰면(%s) 받은 초대도 그대로다', (why, name, roleId, arrange) => {
            arrange()
            const { user } = createGuest(name, roleId)
            insertInvitation(container.cradle, 'P-1', user.employee.employee_id)
            const invitations = () => records(container.cradle.invitationSheet)
            const before = { ...snapshot(), invitations: invitations() }

            expectSkipped(syncWith([person('1', { 메일: GUEST })]), '1', why)
            expect({ ...snapshot(), invitations: invitations() }).toEqual(before)
        })

        it('성명이 빈 임의 사용자는 명부의 성명도 비어 있으면 채우지 않는다', () => {
            createGuest('')
            const before = snapshot()

            expect(syncWith([person('1', { 메일: GUEST, 성명: '' })])).toEqual({ ...NONE, skipped: 1 })
            expect(snapshot()).toEqual(before)
        })

        it.each(['', 'wrong'])('메일이 빈 임의 사용자는 메일이 %j인 명부 행으로 채우지 않는다', (email) => {
            const { user } = createGuest('')
            accountSheet.update(ACCOUNT_COLUMNS.account_id, { 계정_id: String(user.account.account_id), 이메일: '' })
            const before = snapshot()

            expect(syncWith([person('1', { 메일: email })])).toEqual({ ...NONE, skipped: 1 })
            expect(messages('WARN', '1')).toEqual(['인사 명부 3행: 메일이 없거나 형식이 잘못됐습니다'])
            expect(snapshot()).toEqual(before)
        })

        it('임의 사용자를 삭제하고 다시 실행하면 명부대로 추가하고 계정은 차단이다', () => {
            const { user, rows } = createGuest()
            syncWith([person('1', { 메일: GUEST })])
            container.cradle.accountService.softDeleteCustomUser({ account_id: user.account.account_id, requester_id: adminId })
            const deleted = rows()

            expect(sync()).toEqual({ ...NONE, inserted: 1 })
            expect(accountOf('1')).toMatchObject({ 이메일: GUEST, 상태: '차단', 삭제시각: '' })
            expect(rows()).toEqual(deleted)
        })

        it('대소문자만 다른 메일도 겹친다', () => {
            createGuest()
            const before = snapshot()

            expectSkipped(syncWith([person('1', { 메일: 'Guest@EXAMPLE.com' })]), '1', '성명이 다름')
            expect(snapshot()).toEqual(before)
        })

        it('다른 직원이나 명부의 다른 행과도 겹치면 임의 사용자를 이유로 남긴다', () => {
            createGuest()

            expect(syncWith([person('1', { 메일: GUEST }), person('2', { 메일: GUEST })])).toEqual({ ...NONE, skipped: 2 })
            expect(messages('WARN')).toEqual([
                `인사 명부 3행: ${REASON} (성명이 다름)`, `인사 명부 4행: ${REASON} (성명이 다름)`,
            ])
        })
    })

    describe('실행과 로그', () => {
        it.each(['RAW_EMPLOYEE_SHEET', 'RAW_RETIRED_EMPLOYEE_SHEET'])('%s 탭이나 헤더가 없으면 두 탭은 그대로다', (name) => {
            const before = snapshot()
            const { tabs } = container.cradle.rawSheetClient as FakeRawSheetClient

            setRoster([person('1')])
            tabs.get(name)!.headers.shift()
            expect(sync).toThrow(ConfigError)
            tabs.delete(name)
            expect(sync).toThrow(ConfigError)

            expect(snapshot()).toEqual(before)
        })

        it.each([
            ['상태', '차단'],
            ['권한_id', '3'],
            ['삭제시각', '2026-01-01'],
        ])('요청한 사람이 활성 관리자가 아니면(%s) 아무것도 쓰지 않는다', (column, value) => {
            patchAccount('A', { [column]: value })
            const before = snapshot()
            setRoster([person('1')])

            expect(sync).toThrow(ForbiddenError)
            expect(snapshot()).toEqual(before)
        })

        it('WARN은 비교한 순서대로 남고, 저장이 실패해도 남는다', () => {
            syncWith([person('1')])
            employeeSheet.append({ ...employeeOf('1'), 직원_id: 'x', 사번: '9' })
            setRoster([person(''), person('2', { 메일: 'a@example.com' }), person('2', { 메일: 'b@example.com' }), person('3', { 성명: '' }),
                person('1', { 메일: '' }), person('4')], ['', '1'])
            vi.spyOn(container.cradle.employeeSheet, 'insertAll').mockImplementation(() => { throw new Error('저장 실패') })

            const run = container.cradle.employeeSyncService.run(adminId)
            logs = container.cradle.syncRunService.findLogs(run.run_id)

            expect(run.result).toBe('FAILED')
            expect(logs.map((log) => log.level)).toEqual([...Array(8).fill('WARN'), 'ERROR'])
            expect(messages('WARN')).toEqual([
                expect.stringContaining("'직원' 탭 4행"),
                '퇴사자명부 2행: 사번이 없습니다',
                expect.stringContaining('인사 명부 3행: 사번이 없습니다'),
                '인사 명부 4행: 같은 사번에서 메일이 있는 행을 하나로 정할 수 없습니다',
                '인사 명부 5행: 같은 사번에서 메일이 있는 행을 하나로 정할 수 없습니다',
                WARNING,
                '인사 명부 6행: 성명이 없습니다',
                '인사 명부 7행: 메일이 없거나 형식이 잘못돼 저장된 메일을 그대로 둡니다',
            ])
        })

        it('잠금을 얻지 못하면 아무것도 쓰지 않는다', () => {
            const before = snapshot()
            setRoster([person('1')])
            const run = container.cradle.lock.run
            // 시작 기록은 저장하고, 그다음 반영할 때 얻지 못한다
            vi.spyOn(container.cradle.lock, 'run')
                .mockImplementationOnce((task, waitMs) => run(task, waitMs))
                .mockImplementationOnce(() => { throw new LockTimeoutError() })

            expect(sync).toThrow('다른 작업이 진행 중입니다')
            expect(snapshot()).toEqual(before)
        })

        it('로그에 메일 주소와 옮기지 않는 열의 값이 없다', () => {
            syncWith([person('1'), person('2')])
            const rows = [
                person('1', { 메일: 'changed@example.com', 연락처: '010-0000-0000' }), person('2', { 메일: 'broken@' }),
                person('3', { 메일: 'admin@example.com' }), person('4', { 메일: 'wrong@x' }),
            ]

            syncWith(rows, ['2'])

            expect(JSON.stringify(logs)).not.toContain('@')
            expect(JSON.stringify([logs, snapshot()])).not.toContain('010-0000-0000')
        })

        it('시트를 읽고 쓰는 횟수가 직원 수에 따라 늘지 않는다', () => {
            const raw = vi.spyOn(container.cradle.rawSheetClient, 'read')
            const spies = [employeeSheet, accountSheet].flatMap((sheet) =>
                (['read', 'insert', 'insertAll', 'update', 'updateAll'] as const).map((method) => vi.spyOn(sheet, method)))
            const countCalls = (from: number, count: number) => {
                const people = (team: string) => Array.from({ length: count }, (_, index) => person(String(from + index), { 팀: team }))
                const before = people('팀')
                setRoster(before)
                sync()
                raw.mockClear()
                spies.forEach((spy) => spy.mockClear())
                // 추가, 수정, 삭제가 함께 있는 실행
                setRoster([...people('새 팀').slice(1), person(`${from}new`)])
                sync()
                expect(raw).toHaveBeenCalledTimes(2)
                return spies.map((spy) => spy.mock.calls.length)
            }

            const few = countCalls(100, 3)
            expect(countCalls(1000, 60)).toEqual(few)
        })
    })
})
