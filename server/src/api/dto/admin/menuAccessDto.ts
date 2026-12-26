import { DomainError } from '../../../common/errors.ts'
import type { MenuAccessResult } from '../../../domain/setting/dto/settingDto.ts'
import type { Menu } from '../../../domain/setting/entity/menuAccess.ts'
import type { ApiRequest } from '../../types.ts'

export interface UpdateMenuAccessRequest {
    role_id: number
    menu: string
    enabled: boolean
}

export interface MenuAccessResponse {
    roles: {
        role_id: number
        /** 권한 탭에 없으면 null. */
        name: string | null
        menus: Record<Menu, boolean>
    }[]
}

/** 값의 형식만 확인한다. 바꿀 수 있는 권한과 메뉴인지는 service가 확인한다. */
export function parseUpdateMenuAccessRequest({ data }: ApiRequest): UpdateMenuAccessRequest {
    const { role_id, menu, enabled } = (data ?? {}) as Record<string, unknown>
    if (typeof role_id !== 'number' || !Number.isInteger(role_id)) {
        throw new DomainError('role_id이(가) 올바르지 않습니다')
    }
    if (typeof menu !== 'string') {
        throw new DomainError('menu이(가) 올바르지 않습니다')
    }
    if (typeof enabled !== 'boolean') {
        throw new DomainError('enabled이(가) 올바르지 않습니다')
    }
    return { role_id, menu, enabled }
}

export function toMenuAccessResponse(results: MenuAccessResult[]): MenuAccessResponse {
    return { roles: results.map(({ role_id, name, menus }) => ({ role_id, name, menus: { ...menus } })) }
}
