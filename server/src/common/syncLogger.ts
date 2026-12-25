import { formatDateTime } from './dateTime.ts'
import { ConfigError, ForbiddenError, LockTimeoutError, SyncError, type SyncName } from './errors.ts'

/** 시트에 저장할 동기화 로그 한 줄. */
export interface SyncLogRecord {
    /** 로그가 생긴 시각. */
    created_at: string
    level: 'INFO' | 'WARN' | 'ERROR'
    /** 문제가 난 행의 키(사번 등). 행과 상관없으면 빈 문자열. */
    key: string
    message: string
}

export interface SyncLoggerDeps {
    now: () => Date
}

/**
 * 동기화 로그를 레벨별로 GAS 실행 기록에 남기고, 시트에 한 번에 저장할 수 있게 모아 둔다. debug는 모으지 않는다.
 * 모은 로그는 시트에 저장되므로 메일, 토큰, 시트 ID를 넘기지 않는다.
 */
export class SyncLogger {
    private readonly now: () => Date
    private records: SyncLogRecord[] = []

    constructor({ now }: SyncLoggerDeps) {
        this.now = now
    }

    /** 개발 중 확인용. */
    debug(sync: SyncName, message: string, key = ''): void {
        console.log(this.format(sync, message, key))
    }

    /** 시작, 완료, 반영 건수 등 정상 진행 상황. */
    info(sync: SyncName, message: string, key = ''): void {
        console.info(this.format(sync, message, key))
        this.add('INFO', message, key)
    }

    /** 그 행만 건너뛰고 계속하는 문제. */
    warn(sync: SyncName, message: string, key = ''): void {
        console.warn(this.format(sync, message, key))
        this.add('WARN', message, key)
    }

    /** 동기화를 중단하는 문제. detail은 GAS 실행 기록에만 남긴다. */
    error(sync: SyncName, message: string, key = '', detail = message): void {
        console.error(this.format(sync, detail, key))
        this.add('ERROR', message, key)
    }

    /**
     * 공통 에러 처리에서 잡은 에러를 남기고, 모은 내용을 반환한다. SyncError는 담긴 값대로, 그 외 에러는 ERROR로 남긴다.
     * 우리가 만들지 않은 에러의 메시지에는 셀 값이나 시트 ID가 섞일 수 있어 GAS 실행 기록에만 남긴다.
     * notice를 넘기면 모으는 내용 뒤에 마침표로 이어 붙인다.
     * ForbiddenError는 동기화에서 나는 관리자 확인 메시지만 온다. 메일을 담는 로그인의 ForbiddenError는 넘기지 않는다.
     */
    record(sync: SyncName, error: unknown, notice = ''): string {
        const withNotice = (reason: string) => (notice === '' ? reason : `${reason}. ${notice}`)
        if (error instanceof SyncError) {
            const message = withNotice(error.message)
            if (error.type === 'WARN') {
                this.warn(error.sync, message, error.key)
            } else {
                this.error(error.sync, message, error.key)
            }
            return message
        }
        const isOwn = error instanceof ConfigError || error instanceof LockTimeoutError || error instanceof ForbiddenError
        const message = withNotice(isOwn ? error.message : '예상하지 못한 에러')
        this.error(sync, message, '', isOwn ? message : this.toDetail(error))
        return message
    }

    /** 모아 둔 로그를 남긴 순서대로 꺼내고 비운다. */
    take(): SyncLogRecord[] {
        const records = this.records
        this.records = []
        return records
    }

    /** GAS 실행 기록에 남길 내용. 어디서 났는지 알 수 있게 stack이 있으면 stack을 쓴다. */
    private toDetail(error: unknown): string {
        return error instanceof Error ? (error.stack ?? String(error)) : String(error)
    }

    /** `[employee] (26510) 메시지` 형식으로 만든다. 키가 없으면 뺀다. */
    private format(sync: SyncName, message: string, key: string): string {
        return key === '' ? `[${sync}] ${message}` : `[${sync}] (${key}) ${message}`
    }

    private add(level: SyncLogRecord['level'], message: string, key: string): void {
        this.records.push({ created_at: formatDateTime(this.now()), level, key, message })
    }
}
