/** 도메인 규칙을 어긴 요청. 저장하지 않고 이 에러를 던진다. */
export class DomainError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'DomainError'
    }
}

/** 동기화 종류. 새 동기화를 만들면 여기에 추가한다. */
export type SyncName = 'employee'

/** WARN: 그 행만 건너뛰고 계속한다. ERROR: 동기화를 중단한다. */
export type SyncErrorType = 'WARN' | 'ERROR'

/** 동기화 중에 난 에러. 어느 동기화의 어느 행에서 났는지 로그에 남기기 위해 쓴다. */
export class SyncError extends Error {
    readonly sync: SyncName
    readonly type: SyncErrorType
    /** 문제가 난 행의 키(사번 등). 행과 상관없는 에러면 빈 문자열. */
    readonly key: string

    constructor(sync: SyncName, type: SyncErrorType, message: string, key = '') {
        super(message)
        this.name = 'SyncError'
        this.sync = sync
        this.type = type
        this.key = key
    }
}
