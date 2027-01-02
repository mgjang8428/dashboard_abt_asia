import { asValue, type AwilixContainer } from 'awilix/browser'
import { vi } from 'vitest'
import { ACCOUNT_COLUMNS, ACCOUNT_HEADERS } from '../../src/domain/account/repository/mapper/accountMapper.ts'
import type { SheetClient } from '../../src/common/sheet/sheetClient.ts'
import type { Lock } from '../../src/common/lock/scriptLock.ts'
import { nextNum, nextReadableNum, toReadableNum, type SheetRecord, type SheetTable } from '../../src/common/sheet/sheetFormat.ts'
import { createAppContainer, type Cradle } from '../../src/config/container.ts'
import type { RawSheetClient } from '../../src/common/sheet/rawSheetClient.ts'
import { ConfigError, UnauthenticatedError } from '../../src/common/errors.ts'
import type { AccountResult } from '../../src/domain/account/dto/accountDto.ts'
import { Employee } from '../../src/domain/employee/entity/employee.ts'
import type { IdToken } from '../../src/domain/auth/entity/idToken.ts'
import type { GoogleOAuthRepository } from '../../src/domain/auth/repository/googleOAuthRepository.ts'
import type { AccessTokenOwner, AccessTokenRepository } from '../../src/domain/auth/repository/accessTokenRepository.ts'
import { SESSION_HEADERS } from '../../src/domain/auth/repository/mapper/sessionMapper.ts'
import type { TokenGenerator } from '../../src/domain/auth/repository/tokenGenerator.ts'
import { DAILY_LOG_HEADERS } from '../../src/domain/log/repository/mapper/dailyLogMapper.ts'
import { AiSetting, type AiProvider } from '../../src/domain/setting/entity/aiProvider.ts'
import { MenuAccess } from '../../src/domain/setting/entity/menuAccess.ts'
import { SystemSetting } from '../../src/domain/setting/entity/systemSetting.ts'
import type { SettingRepository } from '../../src/domain/setting/repository/settingRepository.ts'
import { ROLE_COLUMNS, ROLE_HEADERS } from '../../src/domain/role/repository/mapper/roleMapper.ts'
import { EMPLOYEE_COLUMNS, EMPLOYEE_HEADERS } from '../../src/domain/employee/repository/mapper/employeeMapper.ts'
import { SYNC_LOG_HEADERS } from '../../src/domain/sync/repository/mapper/syncLogMapper.ts'
import { SYNC_RUN_HEADERS } from '../../src/domain/sync/repository/mapper/syncRunMapper.ts'
import { APPLICANT_COLUMNS, APPLICANT_HEADERS } from '../../src/domain/applicant/repository/mapper/applicantMapper.ts'
import { STAGE_HISTORY_HEADERS } from '../../src/domain/applicant/repository/mapper/stageHistoryMapper.ts'
import { INVITATION_COLUMNS, INVITATION_HEADERS } from '../../src/domain/invitation/repository/mapper/invitationMapper.ts'
import { POSTING_BODY_COLUMN, POSTING_COLUMNS, POSTING_HEADERS } from '../../src/domain/posting/repository/mapper/postingMapper.ts'
import { WIDGET_HEADERS } from '../../src/domain/dashboard/repository/mapper/widgetMapper.ts'

/** 스프레드시트 대신 메모리에 행을 두는 가짜 시트. */
export function fakeSheetClient(headers: readonly string[], sheetName = '시트'): SheetClient {
    const records: SheetRecord[] = []
    let lastNum = 0
    const read = (): SheetTable => ({
        sheetName,
        headers: [...headers],
        rows: records.map((record, index) => ({ rowNumber: index + 2, record: { ...record } })),
    })
    return {
        insert(numColumn, record) {
            lastNum = nextNum(read(), numColumn, lastNum)
            const inserted = { ...record, [numColumn]: String(lastNum) }
            records.push(inserted)
            return { ...inserted }
        },
        insertAll(numColumn, newRecords) {
            return newRecords.map((record) => {
                lastNum = nextReadableNum(read(), numColumn, lastNum)
                const inserted = { ...record, [numColumn]: String(lastNum) }
                records.push(inserted)
                return { ...inserted }
            })
        },
        append(record) {
            records.push({ ...record })
        },
        appendAll(newRecords) {
            records.push(...newRecords.map((record) => ({ ...record })))
        },
        read,
        readColumns: (columns) => read().rows.map(({ rowNumber, record }) => ({
            rowNumber,
            record: Object.fromEntries(columns.map((column) => [column, record[column]])),
        })),
        readRows: (rowNumbers) => rowNumbers.flatMap((rowNumber) => read().rows.filter((row) => row.rowNumber === rowNumber)),
        update(keyColumn, record) {
            const index = records.findIndex((candidate) => candidate[keyColumn] === record[keyColumn])
            if (index < 0) {
                throw new Error(`${keyColumn}=${record[keyColumn]} 행이 없습니다`)
            }
            // 실제 시트처럼 넘긴 열만 바꾼다
            records[index] = { ...records[index], ...record }
        },
        updateAll(keyColumn, changes) {
            const keyOf = (record: SheetRecord) => toReadableNum(record[keyColumn]) ?? record[keyColumn]
            const targets = changes.map((record) => {
                const found = records.flatMap((candidate, index) => (keyOf(candidate) === keyOf(record) ? [index] : []))
                if (found.length !== 1) {
                    throw new ConfigError(`${keyColumn}=${record[keyColumn]} 행이 ${found.length}개입니다`)
                }
                return { index: found[0], record }
            })
            // 실제 시트처럼 record에 없는 열은 그대로 둔다
            targets.forEach(({ index, record }) => {
                records[index] = { ...records[index], ...record }
            })
        },
        updateRow(rowNumber, record) {
            records[rowNumber - 2] = { ...records[rowNumber - 2], ...record }
        },
        delete(keyColumn, keys) {
            const kept = records.filter((record) => !keys.includes(record[keyColumn]))
            records.splice(0, records.length, ...kept)
        },
        deleteRows(rowNumbers, onDeleted) {
            const kept = records.filter((_, index) => !rowNumbers.includes(index + 2))
            const count = records.length - kept.length
            records.splice(0, records.length, ...kept)
            if (count > 0) {
                onDeleted?.(count)
            }
        },
        deleteAllRows: () => records.splice(0).length,
        checkLastNum() {},
        raiseLastNum(numColumn) {
            lastNum = Math.max(lastNum, nextReadableNum(read(), numColumn, 0) - 1)
        },
        resetLastNum(numColumn, referencedNums) {
            lastNum = Math.max(nextReadableNum(read(), numColumn, 0) - 1, ...referencedNums)
        },
    }
}

/** 가짜 RAW 탭. 탭 이름 속성 이름마다 헤더와 행을 직접 넣는다. */
export interface FakeRawSheetClient extends RawSheetClient {
    tabs: Map<string, { headers: string[], records: SheetRecord[] }>
}

/** 넣지 않은 탭이나 빠진 헤더는 실제처럼 ConfigError를 낸다. 쓰기 메서드는 없다. */
export function fakeRawSheetClient(): FakeRawSheetClient {
    const tabs: FakeRawSheetClient['tabs'] = new Map()
    return {
        tabs,
        read({ sheetNameProperty, defaultSheetName }, requiredHeaders) {
            const tab = tabs.get(sheetNameProperty)
            if (!tab) {
                throw new ConfigError(`RAW 스프레드시트에 '${defaultSheetName}' 탭이 없습니다`)
            }
            const missing = requiredHeaders.filter((header) => !tab.headers.includes(header))
            if (missing.length > 0) {
                throw new ConfigError(`'${sheetNameProperty}' 탭에 헤더가 없습니다: ${missing.join(', ')}`)
            }
            return {
                sheetName: sheetNameProperty,
                headers: [...requiredHeaders],
                rows: tab.records.map((record, index) => ({
                    rowNumber: index + 2,
                    record: Object.fromEntries(requiredHeaders.map((header) => [header, record[header] ?? ''])),
                })),
            }
        },
    }
}

/** 실제로 잠그지 않고 바로 실행하는 가짜 잠금. */
export interface FakeLock extends Lock {
    /** 잠금을 건 횟수. 잠금 안에서 다시 건 것은 세지 않는다. */
    count: number
    /** 지금 잠금 안인지. */
    locked: boolean
}

export function fakeLock(): FakeLock {
    const lock: FakeLock = {
        count: 0,
        locked: false,
        run<T>(task: () => T): T {
            if (lock.locked) {
                return task()
            }
            lock.count += 1
            lock.locked = true
            try {
                return task()
            } finally {
                lock.locked = false
            }
        },
    }
    return lock
}

/** 다음에 잠금을 얻기 직전에 다른 요청이 먼저 끝난 상황을 만든다. */
export function beforeNextLock(lock: Lock, other: () => void): void {
    const run = lock.run
    vi.spyOn(lock, 'run').mockImplementationOnce((task) => {
        other()
        return run(task)
    })
}

/** 이후의 시트 접근마다 잠금 안이었는지 기록한다. */
export function watchLock(sheet: SheetClient, lock: Lock) {
    const calls: { method: keyof SheetClient, locked: boolean }[] = []
    const { insert, insertAll, read, update, updateAll, delete: remove } = sheet
    const record = (method: keyof SheetClient) => calls.push({ method, locked: (lock as FakeLock).locked })
    vi.spyOn(sheet, 'insert').mockImplementation((numColumn, row) => {
        record('insert')
        return insert(numColumn, row)
    })
    vi.spyOn(sheet, 'insertAll').mockImplementation((numColumn, rows) => {
        record('insertAll')
        return insertAll(numColumn, rows)
    })
    vi.spyOn(sheet, 'updateAll').mockImplementation((keyColumn, rows) => {
        record('updateAll')
        updateAll(keyColumn, rows)
    })
    vi.spyOn(sheet, 'read').mockImplementation(() => {
        record('read')
        return read()
    })
    vi.spyOn(sheet, 'update').mockImplementation((keyColumn, row) => {
        record('update')
        update(keyColumn, row)
    })
    vi.spyOn(sheet, 'delete').mockImplementation((keyColumn, keys) => {
        record('delete')
        remove(keyColumn, keys)
    })
    return calls
}

/** 호출할 때마다 1분씩 흐르는 시계. 2026-12-22T10:00:00+09:00부터 시작한다. */
export function fakeClock(): () => Date {
    let current = new Date('2026-12-22T01:00:00Z').getTime()
    return () => {
        const date = new Date(current)
        current += 60_000
        return date
    }
}

/** code마다 정해 둔 ID 토큰을 돌려주는 가짜 Google. 정해 두지 않은 code는 교환에 실패한다. */
export function fakeGoogleOAuth(): GoogleOAuthRepository & { idTokens: Map<string, IdToken> } {
    const idTokens = new Map<string, IdToken>()
    return {
        idTokens,
        getClientId: () => 'client-id',
        getAuthUrl: (state) => `https://google.example.com/auth?state=${state}`,
        exchangeCode(code) {
            const idToken = idTokens.get(code)
            if (!idToken) {
                throw new UnauthenticatedError()
            }
            return idToken
        },
    }
}

/** 메모리에 두는 가짜 AccessToken 저장소. */
export function fakeAccessTokenRepository(): AccessTokenRepository & { owners: Map<string, AccessTokenOwner> } {
    const owners = new Map<string, AccessTokenOwner>()
    return {
        owners,
        insert(tokenHash, owner) {
            owners.set(tokenHash, owner)
        },
        find: (tokenHash) => owners.get(tokenHash) ?? null,
        delete(tokenHash) {
            owners.delete(tokenHash)
        },
    }
}

/** 메모리에 두는 가짜 설정 저장소. 처음에는 DEBUG를 끄고 INFO를 켠다. AI 기능은 켜져 있고 고른 AI와 키는 없다. */
export function fakeSettingRepository(): SettingRepository {
    let ai: { enabled: boolean, provider: AiProvider | null } = { enabled: true, provider: null }
    let saved = { log_debug: false, log_info: true }
    const menus = new Map<string, boolean>()
    return {
        find: () => new SystemSetting(saved),
        update({ log_debug, log_info }) {
            saved = { log_debug, log_info }
        },
        findAiSetting: () => new AiSetting(ai),
        hasApiKey: () => false,
        updateAiEnabled(enabled) {
            ai = { ...ai, enabled }
        },
        updateAiProvider(provider) {
            ai = { ...ai, provider }
        },
        findMenuAccess(roleId, menu) {
            const access = MenuAccess.createDefault(roleId, menu)
            access.update(menus.get(`${menu}_${roleId}`) ?? access.enabled)
            return access
        },
        updateMenuAccess({ role_id, menu, enabled }) {
            menus.set(`${menu}_${role_id}`, enabled)
        },
    }
}

/** 부를 때마다 다른 값을 만드는 가짜 토큰 생성기. 해시에는 원문이 그대로 드러나지 않는다. */
export function fakeTokenGenerator(): TokenGenerator {
    let count = 0
    return {
        random: () => `random${count += 1}`,
        hash: (value) => `hash:${[...value].reverse().join('')}`,
    }
}

/** 권한 3개(1 관리자, 2 C레벨, 3 일반)가 들어 있는 가짜 권한 시트. */
export function fakeRoleSheet(): SheetClient {
    const sheet = fakeSheetClient(ROLE_HEADERS, '권한')
    for (const name of ['관리자', 'C레벨', '일반']) {
        sheet.insert(ROLE_COLUMNS.role_id, { [ROLE_COLUMNS.name]: name, [ROLE_COLUMNS.created_at]: '', [ROLE_COLUMNS.updated_at]: '', [ROLE_COLUMNS.deleted_at]: '' })
    }
    return sheet
}

/** 직원 한 명을 시트에 바로 넣고 번호를 반환한다. 시계는 흐르지 않는다. */
export function insertEmployee({ employeeSheet, employeeMapper }: Cradle, name = '홍길동'): number {
    const employee = Employee.create({ employee_no: '', name, corporation: '', team: '', part: '', joined_on: '', english_nickname: '', position: '', job: '', category: '' }, '')
    const record = employeeSheet.insert(EMPLOYEE_COLUMNS.employee_id, employeeMapper.toRecord(employee))
    return employeeMapper.toEntity(record).employee_id!
}

/** 새 직원과 그 직원의 계정을 만든다. */
export function createAccount(cradle: Cradle, email: string, roleId = 3): AccountResult {
    return cradle.accountService.create({ employee_id: insertEmployee(cradle), email, role_id: roleId })
}

/** 시트에서 계정의 상태를 직접 바꾼다. */
export function writeStatus({ accountSheet }: Cradle, accountId: number, status: string): void {
    const row = accountSheet.read().rows.find(({ record }) => record[ACCOUNT_COLUMNS.account_id] === String(accountId))!
    accountSheet.update(ACCOUNT_COLUMNS.account_id, { ...row.record, [ACCOUNT_COLUMNS.status]: status })
}

/** 아직 저장하지 않은 로그를 [레벨, 내용]으로 꺼낸다. */
export function takeLogs({ logger }: Cradle): [string, string][] {
    return logger.take().map(({ level, message }) => [level, message])
}

/** 시트에 저장된 로그를 오래된 것부터 [레벨, 내용]으로 읽는다. */
export function savedLogs({ logSheet }: Cradle): [string, string][] {
    return logSheet.read().rows.flatMap(({ record }) =>
        (JSON.parse(record.로그) as { level: string, message: string }[]).map(({ level, message }): [string, string] => [level, message]))
}

/** 실제 컨테이너에서 시트, 잠금, 시계, Google, 토큰 저장·생성만 가짜로 바꾼 것. */
export function createTestContainer() {
    return registerFakes(createAppContainer())
}

/** 이미 만들어진 컨테이너를 가짜로 바꾼다. controller처럼 앱의 컨테이너를 직접 쓰는 코드를 테스트할 때 쓴다. */
export function registerFakes(container: AwilixContainer<Cradle>): AwilixContainer<Cradle> {
    container.cache.clear()
    return container.register({
        now: asValue(fakeClock()),
        lock: asValue(fakeLock()),
        accountSheet: asValue(fakeSheetClient(ACCOUNT_HEADERS, '직원_계정')),
        employeeSheet: asValue(fakeSheetClient(EMPLOYEE_HEADERS, '직원')),
        roleSheet: asValue(fakeRoleSheet()),
        googleOAuthRepository: asValue(fakeGoogleOAuth()),
        accessTokenRepository: asValue(fakeAccessTokenRepository()),
        tokenGenerator: asValue(fakeTokenGenerator()),
        sessionSheet: asValue(fakeSheetClient(SESSION_HEADERS)),
        settingRepository: asValue(fakeSettingRepository()),
        rawSheetClient: asValue(fakeRawSheetClient()),
        syncRunSheet: asValue(fakeSheetClient(SYNC_RUN_HEADERS, '동기화_실행')),
        syncLogSheet: asValue(fakeSheetClient(SYNC_LOG_HEADERS, '동기화_로그')),
        logSheet: asValue(fakeSheetClient(DAILY_LOG_HEADERS, '시스템_로그')),
        postingSheet: asValue(fakeSheetClient(POSTING_HEADERS, '공고')),
        applicantSheet: asValue(fakeSheetClient(APPLICANT_HEADERS, '지원자')),
        stageHistorySheet: asValue(fakeSheetClient(STAGE_HISTORY_HEADERS, '단계_이력')),
        invitationSheet: asValue(fakeSheetClient(INVITATION_HEADERS, '면접관_초대')),
        widgetSheet: asValue(fakeSheetClient(WIDGET_HEADERS, '대시보드_칸')),
    })
}

/** 소프트 삭제된 권한 행을 시트에 넣고 그 번호를 반환한다. */
export function insertDeletedRole({ roleSheet }: Cradle): number {
    const record = roleSheet.insert(ROLE_COLUMNS.role_id, {
        [ROLE_COLUMNS.name]: '삭제된 권한', [ROLE_COLUMNS.created_at]: '', [ROLE_COLUMNS.updated_at]: '', [ROLE_COLUMNS.deleted_at]: '2026-12-01T00:00:00+09:00',
    })
    return Number(record[ROLE_COLUMNS.role_id])
}

/** 시트에서 권한을 소프트 삭제한다. */
export function deleteRole({ roleSheet }: Cradle, roleId: number): void {
    const row = roleSheet.read().rows.find(({ record }) => record[ROLE_COLUMNS.role_id] === String(roleId))!
    roleSheet.update(ROLE_COLUMNS.role_id, { ...row.record, [ROLE_COLUMNS.deleted_at]: '2026-12-22T10:00:00+09:00' })
}

/** 열 이름 대신 엔티티의 값 이름으로 적은 행을 만든다. 적지 않은 열은 빈 칸이다. */
function toSheetRecord<T extends Record<string, string>>(columns: T, values: Partial<Record<keyof T, string>>): SheetRecord {
    return Object.fromEntries(Object.entries(columns).map(([field, column]) => [column, values[field] ?? '']))
}

/** 공고 한 행을 시트에 바로 넣는다. */
export function insertPosting(
    { postingSheet }: Cradle,
    { body_html = '', ...values }: Partial<Record<keyof typeof POSTING_COLUMNS | 'body_html', string>>,
): void {
    postingSheet.append({ ...toSheetRecord(POSTING_COLUMNS, values), [POSTING_BODY_COLUMN]: body_html })
}

/** 지원자 한 행을 시트에 바로 넣는다. */
export function insertApplicant({ applicantSheet }: Cradle, values: Partial<Record<keyof typeof APPLICANT_COLUMNS, string>>): void {
    applicantSheet.append(toSheetRecord(APPLICANT_COLUMNS, values))
}

/** 초대 한 행을 시트에 바로 넣는다. 번호를 적지 않으면 순서대로 매긴다. */
export function insertInvitation(
    { invitationSheet }: Cradle, postingId: string, employeeId: number, deletedAt = '', inviterId = 1,
): void {
    invitationSheet.append(toSheetRecord(INVITATION_COLUMNS, {
        invitation_id: String(invitationSheet.read().rows.length + 1),
        posting_id: postingId,
        participant_id: String(employeeId),
        inviter_id: String(inviterId),
        deleted_at: deletedAt,
    }))
}
