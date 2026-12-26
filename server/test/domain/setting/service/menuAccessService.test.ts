import { describe, expect, it } from 'vitest'
import { createTestContainer } from '../../../support/fakes.ts'

describe('menuAccessService', () => {
    it('볼 수 있는 메뉴를 화면 순서로 찾고, 바꾼 값을 적용한다', () => {
        const { menuAccessService } = createTestContainer().cradle
        const general = { is_admin: false, role_id: 3 }

        expect(menuAccessService.findViewableMenus(general)).toEqual(['recruit'])
        menuAccessService.update({ role_id: 3, menu: 'dashboard', enabled: true })

        expect(menuAccessService.findViewableMenus(general)).toEqual(['recruit', 'dashboard'])
        expect(menuAccessService.findViewableMenus({ is_admin: false, role_id: 2 })).toEqual(['recruit'])
    })
})
