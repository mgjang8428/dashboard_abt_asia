import { beforeEach, describe, expect, it } from 'vitest'
import type { Cradle } from '../../../../src/config/container.ts'
import { createTestContainer, deleteRole } from '../../../support/fakes.ts'

describe('roleService', () => {
    let cradle: Cradle

    beforeEach(() => {
        cradle = createTestContainer().cradle
    })

    it('권한을 시트 순서대로 찾는다', () => {
        expect(cradle.roleService.findAll()).toEqual([
            { role_id: 1, name: '관리자' }, { role_id: 2, name: 'C레벨' }, { role_id: 3, name: '면접관' }, { role_id: 4, name: '일반' },
        ])
        expect(cradle.roleService.findById(3)).toEqual({ role_id: 3, name: '면접관' })
    })

    it('없거나 삭제된 권한은 찾지 않는다', () => {
        deleteRole(cradle, 3)

        expect(cradle.roleService.findAll().map((role) => role.role_id)).toEqual([1, 2, 4])
        expect(cradle.roleService.findById(3)).toBeNull()
        expect(cradle.roleService.findById(99)).toBeNull()
    })
})
