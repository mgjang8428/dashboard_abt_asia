import type { Employee } from '../entity/employee.ts'

export interface CreateEmployeeCommand {
    /** 사번. 임의 사용자면 빈 문자열. */
    employee_no: string
    name: string
    corporation: string
    team: string
    part: string
    /** 입사일 `YYYY-MM-DD`. 없으면 빈 문자열. */
    joined_on: string
    english_nickname: string
    /** 직책. */
    position: string
    /** 직무. */
    job: string
    /** 구분. */
    category: string
}

/** 바꿀 값만 담는다. */
export type UpdateEmployeeCommand = Partial<CreateEmployeeCommand>

/** 저장된 직원. */
export interface EmployeeResult {
    employee_id: number
    employee_no: string
    name: string
    corporation: string
    team: string
    part: string
    joined_on: string
    english_nickname: string
    position: string
    job: string
    category: string
    /** 동기화 경고 사유. 없으면 빈 문자열. */
    sync_warning: string
    /** 임의 사용자(사번 없이 관리자가 등록한 사람)인지. */
    is_custom: boolean
    created_at: string
    updated_at: string
    /** 비어 있으면 유효한 직원, 값이 있으면 소프트 삭제된 직원. */
    deleted_at: string
}

/** 저장된 직원에만 쓴다. 저장하기 전에는 번호가 없다. */
export function toEmployeeResult(employee: Employee): EmployeeResult {
    return {
        employee_id: employee.employee_id!,
        employee_no: employee.employee_no,
        name: employee.name,
        corporation: employee.corporation,
        team: employee.team,
        part: employee.part,
        joined_on: employee.joined_on,
        english_nickname: employee.english_nickname,
        position: employee.position,
        job: employee.job,
        category: employee.category,
        sync_warning: employee.sync_warning,
        is_custom: employee.isCustom(),
        created_at: employee.created_at,
        updated_at: employee.updated_at,
        deleted_at: employee.deleted_at,
    }
}

/** 동기화로 기존 직원 한 명을 바꾸는 값. */
export interface SyncEmployeeChange {
    employee_id: number
    /** RESTORE는 삭제된 직원을 되살리고, DELETE는 소프트 삭제한다. */
    action: 'UPDATE' | 'RESTORE' | 'DELETE'
    profile?: UpdateEmployeeCommand
    sync_warning: string
}

/** 동기화로 여러 직원을 한 번에 추가하고 바꾼다. */
export interface SyncEmployeeCommand {
    creates: (CreateEmployeeCommand & { sync_warning: string })[]
    changes: SyncEmployeeChange[]
}

/** 시트에서 사람이 고쳐야 하는 칸의 위치. */
export interface SheetPlaceResult {
    sheet_name: string
    row_number: number
    column: string
}

/** 초기화가 지울 직원을 고르는 데 쓰는 직원 탭 전체. */
export interface EmployeeResetSnapshotResult {
    /** 삭제된 직원까지 포함한다. */
    employees: { row_number: number, employee_id: number, is_custom: boolean }[]
    /** 번호 칸이 잘못됐거나 직원_id가 겹치는 칸. */
    invalid_places: SheetPlaceResult[]
}

/** 번호 칸이 잘못돼 읽을 수 없는 직원 행. */
export interface InvalidEmployeeRowResult {
    sheet_name: string
    row_number: number
    column: string
    employee_no: string
}

/** 동기화가 비교할 직원 탭 전체. */
export interface EmployeeSnapshotResult {
    /** 삭제된 직원까지 포함한다. */
    employees: EmployeeResult[]
    invalid_rows: InvalidEmployeeRowResult[]
}
