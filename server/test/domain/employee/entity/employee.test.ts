import { describe, expect, it } from 'vitest'
import { Employee } from '../../../../src/domain/employee/entity/employee.ts'

describe('Employee의 동기화 경고', () => {
    it('바뀔 때만 수정 시각을 기록한다', () => {
        const employee = Employee.create({
            employee_no: '1', name: '가짜', corporation: '', team: '', part: '', joined_on: '',
            english_nickname: '', position: '', job: '', category: '',
        }, '처음')

        expect(employee.changeSyncWarning('', '나중')).toBe(false)
        expect(employee.updated_at).toBe('처음')
        expect(employee.changeSyncWarning('확인', '나중')).toBe(true)
        expect(employee).toMatchObject({ sync_warning: '확인', updated_at: '나중' })
    })
})
