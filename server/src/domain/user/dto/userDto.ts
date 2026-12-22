import type { User } from '../entity/user.ts'

export interface CreateUserCommand {
    /** 연결할 계정 번호. 계정이 없으면 null. */
    account_num: number | null
    /** 사번. 직원이 아니면 빈 문자열. */
    employee_no: string
    name: string
    english_name: string
    corporation: string
    work_location: string
    team: string
    part: string
    position: string
    job: string
    employment_type: string
    /** 그룹입사일 `YYYY-MM-DD`. 없으면 빈 문자열. */
    group_joined_on: string
}

/** 바꿀 값만 담는다. */
export type UpdateUserCommand = Partial<CreateUserCommand>

/** 저장된 사용자. */
export interface UserResult {
    user_num: number
    /** 연결된 계정 번호. 계정이 없으면 null. */
    account_num: number | null
    employee_no: string
    name: string
    english_name: string
    corporation: string
    work_location: string
    team: string
    part: string
    position: string
    job: string
    employment_type: string
    group_joined_on: string
    created_at: string
    updated_at: string
    /** 비어 있으면 유효한 사용자, 값이 있으면 소프트 삭제된 사용자. */
    deleted_at: string
}

/** 저장된 사용자에만 쓴다. 저장하기 전에는 번호가 없다. */
export function toUserResult(user: User): UserResult {
    return {
        user_num: user.user_num!,
        account_num: user.account_num,
        employee_no: user.employee_no,
        name: user.name,
        english_name: user.english_name,
        corporation: user.corporation,
        work_location: user.work_location,
        team: user.team,
        part: user.part,
        position: user.position,
        job: user.job,
        employment_type: user.employment_type,
        group_joined_on: user.group_joined_on,
        created_at: user.created_at,
        updated_at: user.updated_at,
        deleted_at: user.deleted_at,
    }
}
