/** 권한 탭에서 C레벨과 면접관의 번호. */
const C_LEVEL_ROLE_ID = 2
const INTERVIEWER_ROLE_ID = 3

/**
 * 공고 하나의 지원자를 어디까지 볼 수 있는지.
 * FULL: 전부, WITH_SALARY: 메모 제외, WITHOUT_SALARY: 연봉·메모·오퍼레터 기간 제외, NONE: 볼 수 없음.
 */
export type ViewScope = 'FULL' | 'WITH_SALARY' | 'WITHOUT_SALARY' | 'NONE'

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
    return roleId === INTERVIEWER_ROLE_ID ? 'WITHOUT_SALARY' : 'NONE'
}
