import { describe, expect, it } from 'vitest'
import { SyncError } from '../../src/common/errors.ts'

describe('SyncError', () => {
    it('동기화 종류, type, 메시지, 행의 키를 담는다', () => {
        const error = new SyncError('employee', 'WARN', 'name은 필수입니다', '26510')

        expect(error).toBeInstanceOf(Error)
        expect(error).toMatchObject({ sync: 'employee', type: 'WARN', message: 'name은 필수입니다', key: '26510' })
    })

    it('행과 상관없는 에러는 키가 빈 문자열이다', () => {
        expect(new SyncError('employee', 'ERROR', '탭이 없습니다').key).toBe('')
    })
})
