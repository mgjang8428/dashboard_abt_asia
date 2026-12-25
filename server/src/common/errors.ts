/** 도메인 규칙을 어긴 요청. 저장하지 않고 이 에러를 던진다. */
export class DomainError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'DomainError'
    }
}

/** 로그인하지 않았거나 로그인이 만료된 요청. */
export class UnauthenticatedError extends Error {
    constructor(message = '다시 로그인해 주세요') {
        super(message)
        this.name = 'UnauthenticatedError'
    }
}

/** 누구인지는 확인했지만 허용되지 않은 요청. */
export class ForbiddenError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'ForbiddenError'
    }
}

/** 없는 API를 부른 요청. */
export class NotFoundError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'NotFoundError'
    }
}

/** 시트 구성이나 스크립트 속성이 잘못됨. 메시지는 시트의 로그에도 남으므로 셀 값, 메일, 토큰, 시트 ID를 넣지 않는다. */
export class ConfigError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'ConfigError'
    }
}

/** 다른 작업이 잠금을 쓰고 있어 기다리는 시간 안에 얻지 못함. */
export class LockTimeoutError extends Error {
    constructor() {
        super('다른 작업이 진행 중입니다. 잠시 뒤 다시 시도해 주세요')
        this.name = 'LockTimeoutError'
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
