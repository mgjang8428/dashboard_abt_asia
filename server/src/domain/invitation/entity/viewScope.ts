/** 권한 탭에서 C레벨, 면접관, 일반의 번호. */
const C_LEVEL_ROLE_ID = 2
const INTERVIEWER_ROLE_ID = 3
const GENERAL_ROLE_ID = 4

/**
 * 공고 하나의 지원자를 어디까지 볼 수 있는지.
 * FULL: 전부, WITH_SALARY: 메모 제외, WITHOUT_SALARY: 연봉·메모·오퍼레터 기간 제외, NONE: 볼 수 없음.
 */
export type ViewScope = 'FULL' | 'WITH_SALARY' | 'WITHOUT_SALARY' | 'NONE'

/** 공고 목록에서도 초대받은 공고만 보는 사람인지 확인한다. 면접관이 그렇다. */
export function seesOnlyInvitedPostings(isAdmin: boolean, roleId: number): boolean {
    return !isAdmin && roleId === INTERVIEWER_ROLE_ID
}

/** 초대할 수 있는 권한인지 확인한다. 관리자는 초대 없이 모두 보고, 모르는 번호는 시트가 잘못된 것이다. */
export function isInvitableRole(roleId: number): boolean {
    return roleId === C_LEVEL_ROLE_ID || roleId === INTERVIEWER_ROLE_ID || roleId === GENERAL_ROLE_ID
}

/** 관리자 여부, 권한 번호, 그 공고에 초대받았는지로 볼 수 있는 범위를 정한다. */
export function decideViewScope(isAdmin: boolean, roleId: number, isInvited: boolean): ViewScope {
    if (isAdmin) {
        return 'FULL'
    }
    if (!isInvited) {
        return 'NONE'
    }
    if (roleId === C_LEVEL_ROLE_ID) {
        return 'WITH_SALARY'
    }
    return roleId === INTERVIEWER_ROLE_ID || roleId === GENERAL_ROLE_ID ? 'WITHOUT_SALARY' : 'NONE'
}
