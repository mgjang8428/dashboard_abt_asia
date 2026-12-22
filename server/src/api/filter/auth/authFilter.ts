import { UnauthenticatedError } from '../../../common/errors.ts'
import type { Filter } from '../../types.ts'

/** 로그인한 요청만 통과시킨다. 토큰 확인을 구현하기 전까지는 모두 막는다. */
export const authFilter: Filter = () => {
    throw new UnauthenticatedError()
}
