import { describe, expect, it } from 'vitest'
import { ROLE_HEADERS, RoleMapper } from '../../../../../src/domain/role/repository/mapper/roleMapper.ts'

describe('roleMapper', () => {
    const record = { 권한_id: '2', 권한명: 'C레벨', 등록시각: '등록', 수정시각: '수정', 삭제시각: '삭제' }

    it('시트의 각 열을 맞는 값으로 읽는다', () => {
        expect({ ...new RoleMapper().toEntity(record) }).toEqual({
            role_id: 2, name: 'C레벨', created_at: '등록', updated_at: '수정', deleted_at: '삭제',
        })
    })

    it('헤더는 권한 탭의 열과 같다', () => {
        expect(ROLE_HEADERS).toEqual(Object.keys(record))
    })
})
