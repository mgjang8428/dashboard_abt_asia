/** 번호 생성·고유성 확인·저장을 한 번에 처리할 때 쓰는 잠금. */
export interface Lock {
    /** 잠금을 얻어 task를 실행하고, 끝나면 푼다. */
    run<T>(task: () => T): T
}

const WAIT_MS = 10_000

/** 스크립트 전체에 거는 잠금(LockService). 10초 안에 잠금을 얻지 못하면 에러를 낸다. */
export class ScriptLock implements Lock {
    run<T>(task: () => T): T {
        const lock = LockService.getScriptLock()
        lock.waitLock(WAIT_MS)
        try {
            const result = task()
            // 다음 실행이 방금 쓴 값을 읽도록, 잠금을 풀기 전에 시트에 반영한다
            SpreadsheetApp.flush()
            return result
        } finally {
            lock.releaseLock()
        }
    }
}
