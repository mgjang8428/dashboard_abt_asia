/** 권한 탭에서 C레벨, 일반의 번호. 면접관은 권한이 아니라 공고마다의 초대로 정한다. */
const C_LEVEL_ROLE_ID = 2
export const GENERAL_ROLE_ID = 3

/**
 * 공고 하나의 지원자를 어디까지 볼 수 있는지.
 * FULL: 전부, WITH_SALARY: 메모 제외, WITHOUT_SALARY: 연봉·메모·입사 프로세스 기간 제외, NONE: 볼 수 없음.
 */
export type ViewScope = 'FULL' | 'WITH_SALARY' | 'WITHOUT_SALARY' | 'NONE'

/** 초대할 수 있는 권한인지 확인한다. 관리자는 초대 없이 모두 보고, 모르는 번호는 시트가 잘못된 것이다. */
export function isInvitableRole(roleId: number): boolean {
    return roleId === C_LEVEL_ROLE_ID || roleId === GENERAL_ROLE_ID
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
    return roleId === GENERAL_ROLE_ID ? 'WITHOUT_SALARY' : 'NONE'
}
