import { describe, expect, it } from 'vitest'
import { isCompanyEmail } from '../../../../src/domain/invitation/entity/companyEmail.ts'

describe('isCompanyEmail', () => {
    it('@ 뒤가 회사 도메인과 정확히 같을 때만 회사 메일이다', () => {
        expect(isCompanyEmail('a@abtbeauty.com')).toBe(true)
        for (const email of ['a@sub.abtbeauty.com', 'a@xabtbeauty.com', 'a@abtbeauty.com.example.com', 'a@example.com']) {
            expect(isCompanyEmail(email), email).toBe(false)
        }
    })
})
