import { LockTimeoutError } from '../errors.ts'

/** 번호 생성·고유성 확인·저장을 한 번에 처리할 때 쓰는 잠금. */
export interface Lock {
    /** 잠금을 얻어 task를 실행하고, 끝나면 푼다. 이미 잠금 안이면 그 잠금으로 실행한다. waitMs 안에 얻지 못하면 LockTimeoutError를 낸다. */
    run<T>(task: () => T, waitMs?: number): T
}

const WAIT_MS = 10_000

/** 스크립트 전체에 거는 잠금(LockService). 따로 정하지 않으면 10초까지 기다린다. */
export class ScriptLock implements Lock {
    private locked = false

    run<T>(task: () => T, waitMs = WAIT_MS): T {
        // 안쪽에서 풀면 바깥 잠금까지 풀리므로 다시 걸지 않는다
        if (this.locked) {
            return task()
        }
        const lock = LockService.getScriptLock()
        try {
            lock.waitLock(waitMs)
        } catch (error) {
            console.warn(`잠금 대기 실패: ${String(error)}`)
            throw new LockTimeoutError()
        }
        this.locked = true
        try {
            const result = task()
            // 다음 실행이 방금 쓴 값을 읽도록, 잠금을 풀기 전에 시트에 반영한다
            SpreadsheetApp.flush()
            return result
        } catch (error) {
            this.flushQuietly()
            throw error
        } finally {
            this.locked = false
            lock.releaseLock()
        }
    }

    /** 도중에 실패해도 그때까지 쓴 값을 시트에 반영한다. 반영에 실패해도 원래 에러를 가리지 않게 로그만 남긴다. */
    private flushQuietly(): void {
        try {
            SpreadsheetApp.flush()
        } catch (error) {
            console.error(`시트 반영 실패: ${String(error)}`)
        }
    }
}
