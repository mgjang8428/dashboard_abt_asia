import { describe, expect, it } from 'vitest'
import { toEmployeeResult } from '../../../../src/domain/employee/dto/employeeDto.ts'
import { EMPLOYEE_HEADERS, EmployeeMapper } from '../../../../src/domain/employee/repository/mapper/employeeMapper.ts'

describe('toEmployeeResult', () => {
    it('엔티티의 값을 빠짐없이 같은 이름으로 옮기고 임의 사용자인지 담는다', () => {
        const employee = new EmployeeMapper().toEntity({
            ...Object.fromEntries(EMPLOYEE_HEADERS.map((header) => [header, `${header} 값`])),
            직원_id: '1',
        })

        expect(toEmployeeResult(employee)).toEqual({ ...employee, is_custom: false })
        employee.employee_no = ''
        expect(toEmployeeResult(employee).is_custom).toBe(true)
    })
})
