import { describe, expect, it, vi } from 'vitest'
import { MenuAccess, canViewMenu, isMenu } from '../../../../src/domain/setting/entity/menuAccess.ts'

describe('MenuAccess', () => {
    it('바뀌었는지 반환한다', () => {
        const access = MenuAccess.createDefault(3, 'dashboard')

        expect(access.update(false)).toBe(false)
        expect(access.update(true)).toBe(true)
        expect(access.enabled).toBe(true)
    })

    it('관리자는 저장된 값을 읽지 않고, 모르는 권한은 거부한다', () => {
        const find = vi.fn(() => new MenuAccess({ role_id: 2, menu: 'recruit', enabled: true }))

        expect(canViewMenu(true, 1, 'dashboard', find)).toBe(true)
        expect(canViewMenu(false, 4, 'recruit', find)).toBe(false)
        expect(find).not.toHaveBeenCalled()
        expect(canViewMenu(false, 2, 'recruit', find)).toBe(true)
    })

    it.each(['__proto__', 'constructor', 'toString', ''])('%j은 메뉴가 아니다', (name) => {
        expect(isMenu(name)).toBe(false)
    })
})
