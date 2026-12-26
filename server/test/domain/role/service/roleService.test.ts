import { beforeEach, describe, expect, it } from 'vitest'
import type { Cradle } from '../../../../src/config/container.ts'
import { createTestContainer, deleteRole, insertDeletedRole } from '../../../support/fakes.ts'

describe('roleService', () => {
    let cradle: Cradle

    beforeEach(() => {
        cradle = createTestContainer().cradle
    })

    it('권한을 시트 순서대로 찾는다', () => {
        expect(cradle.roleService.findAll()).toEqual([
            { role_id: 1, name: '관리자' }, { role_id: 2, name: 'C레벨' }, { role_id: 3, name: '일반' },
        ])
        expect(cradle.roleService.findById(2)).toEqual({ role_id: 2, name: 'C레벨' })
    })

    it('없거나 삭제된 권한은 찾지 않는다', () => {
        const deletedId = insertDeletedRole(cradle)
        deleteRole(cradle, 2)

        expect(cradle.roleService.findAll().map((role) => role.role_id)).toEqual([1, 3])
        expect(cradle.roleService.findById(2)).toBeNull()
        expect(cradle.roleService.findById(deletedId)).toBeNull()
        expect(cradle.roleService.findById(99)).toBeNull()
    })
})
