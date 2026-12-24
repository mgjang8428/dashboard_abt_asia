import { SyncError, type SyncName } from './errors.ts'

/** 동기화 로그를 레벨별로 남긴다. 지금은 GAS 실행 기록에만 남기고, Sheets 기록은 동기화를 구현할 때 붙인다. */
export class SyncLogger {
    /** 개발 중 확인용. */
    debug(sync: SyncName, message: string, key = ''): void {
        console.log(this.format(sync, message, key))
    }

    /** 시작, 완료, 반영 건수 등 정상 진행 상황. */
    info(sync: SyncName, message: string, key = ''): void {
        console.info(this.format(sync, message, key))
    }

    /** 그 행만 건너뛰고 계속하는 문제. */
    warn(sync: SyncName, message: string, key = ''): void {
        console.warn(this.format(sync, message, key))
    }

    /** 동기화를 중단하는 문제. */
    error(sync: SyncName, message: string, key = ''): void {
        console.error(this.format(sync, message, key))
    }

    /** 공통 에러 처리에서 잡은 에러를 남긴다. SyncError는 담긴 값대로, 그 외 에러는 ERROR로 남긴다. */
    record(sync: SyncName, error: unknown): void {
        if (!(error instanceof SyncError)) {
            this.error(sync, String(error))
        } else if (error.type === 'WARN') {
            this.warn(error.sync, error.message, error.key)
        } else {
            this.error(error.sync, error.message, error.key)
        }
    }

    /** `[employee] (26510) 메시지` 형식으로 만든다. 키가 없으면 뺀다. */
    private format(sync: SyncName, message: string, key: string): string {
        return key === '' ? `[${sync}] ${message}` : `[${sync}] (${key}) ${message}`
    }
}
