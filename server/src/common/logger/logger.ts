import { formatDateTime } from '../dateTime.ts'

export const LOG_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR'] as const

export type LogLevel = typeof LOG_LEVELS[number]

/** 요청을 처리하는 동안 생긴 로그 하나. */
export interface LogRecord {
    /** 로그가 생긴 시각. */
    created_at: string
    level: LogLevel
    message: string
    /** true면 쓰려는 셀에 같은 내용이 있을 때 시트에 다시 적지 않는다. */
    once?: boolean
}

export interface LoggerDeps {
    now: () => Date
}

/**
 * 로그를 레벨별로 GAS 실행 기록에 남기고, 응답한 뒤 시트에 한 번에 저장할 수 있게 모아 둔다.
 * 누가 했는지 알 수 있는 값(메일, 성명)과 토큰은 넘기지 않는다.
 */
export class Logger {
    private readonly now: () => Date
    private records: LogRecord[] = []

    constructor({ now }: LoggerDeps) {
        this.now = now
    }

    /** 문제를 찾을 때 보는 자세한 내용. */
    debug(message: string): void {
        console.log(message)
        this.add('DEBUG', message)
    }

    /** 정상적으로 일어난 일. */
    info(message: string): void {
        console.info(message)
        this.add('INFO', message)
    }

    /** 처리는 했지만 확인이 필요한 일. */
    warn(message: string): void {
        console.warn(message)
        this.add('WARN', message)
    }

    /** 요청마다 다시 생기는 WARN. 시트에는 같은 셀에 한 번만 적는다. */
    warnOnce(message: string): void {
        console.warn(message)
        this.add('WARN', message, true)
    }

    /** 처리하지 못한 문제. detail(stack 등)은 GAS 실행 기록에만 남긴다. */
    error(message: string, detail = message): void {
        console.error(detail)
        this.add('ERROR', message)
    }

    /** 모아 둔 로그를 꺼내고 비운다. */
    take(): LogRecord[] {
        const records = this.records
        this.records = []
        return records
    }

    private add(level: LogLevel, message: string, once?: boolean): void {
        this.records.push({ created_at: formatDateTime(this.now()), level, message, ...(once && { once }) })
    }
}
