/** 동기화 한 번이 반영한 수. 앞의 넷은 직원 수(한 명은 한 번만), 뒤의 둘은 인사 명부의 행 수다. */
export interface SyncCountResult {
    inserted: number
    updated: number
    deleted: number
    restored: number
    /** 문제가 있어 반영하지 않은 행 수. */
    skipped: number
    /** 정상적으로 제외한 중복 사번 행 수. */
    duplicated: number
}
