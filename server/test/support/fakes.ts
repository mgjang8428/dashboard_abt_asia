import { asValue } from 'awilix/browser'
import { vi } from 'vitest'
import { ACCOUNT_HEADERS } from '../../src/domain/account/repository/mapper/accountMapper.ts'
import type { SheetClient } from '../../src/common/sheet/sheetClient.ts'
import type { Lock } from '../../src/common/lock/scriptLock.ts'
import { nextNum, type SheetRecord, type SheetTable } from '../../src/common/sheet/sheetFormat.ts'
import { createAppContainer } from '../../src/config/container.ts'
import { USER_HEADERS } from '../../src/domain/user/repository/mapper/userMapper.ts'

/** 스프레드시트 대신 메모리에 행을 두는 가짜 시트. */
export function fakeSheetClient(headers: readonly string[]): SheetClient {
    const records: SheetRecord[] = []
    let lastNum = 0
    const read = (): SheetTable => ({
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
        read,
        update(keyColumn, record) {
            const index = records.findIndex((candidate) => candidate[keyColumn] === record[keyColumn])
            if (index < 0) {
                throw new Error(`${keyColumn}=${record[keyColumn]} 행이 없습니다`)
            }
            records[index] = { ...record }
        },
    }
}

/** 잠금 없이 바로 실행하고, 몇 번 잠금을 걸었는지 센다. */
export function fakeLock(): Lock & { count: number } {
    const lock = {
        count: 0,
        run<T>(task: () => T): T {
            lock.count += 1
            return task()
        },
    }
    return lock
}

/** 이후의 시트 접근마다 잠금 안이었는지 기록한다. */
export function watchLock(sheet: SheetClient, lock: Lock) {
    const calls: { method: keyof SheetClient, locked: boolean }[] = []
    let depth = 0
    const run = lock.run.bind(lock)
    vi.spyOn(lock, 'run').mockImplementation(<T>(task: () => T): T => run(() => {
        depth += 1
        try {
            return task()
        } finally {
            depth -= 1
        }
    }))

    const { insert, read, update } = sheet
    const record = (method: keyof SheetClient) => calls.push({ method, locked: depth > 0 })
    vi.spyOn(sheet, 'insert').mockImplementation((numColumn, row) => {
        record('insert')
        return insert(numColumn, row)
    })
    vi.spyOn(sheet, 'read').mockImplementation(() => {
        record('read')
        return read()
    })
    vi.spyOn(sheet, 'update').mockImplementation((keyColumn, row) => {
        record('update')
        update(keyColumn, row)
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

/** 실제 컨테이너에서 시트, 잠금, 시계만 가짜로 바꾼 것. */
export function createTestContainer() {
    return createAppContainer().register({
        now: asValue(fakeClock()),
        lock: asValue(fakeLock()),
        accountSheet: asValue(fakeSheetClient(ACCOUNT_HEADERS)),
        userSheet: asValue(fakeSheetClient(USER_HEADERS)),
    })
}
