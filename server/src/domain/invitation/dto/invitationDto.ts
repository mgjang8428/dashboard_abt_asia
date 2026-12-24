import type { ViewScope } from '../entity/viewScope.ts'

export type { ViewScope }

/** 볼 수 있는 범위를 알고 싶은 사람과 공고. */
export interface FindViewScopeQuery {
    is_admin: boolean
    role_id: number
    /** 초대는 직원 번호로 확인한다. */
    employee_id: number
    posting_ids: string[]
}
