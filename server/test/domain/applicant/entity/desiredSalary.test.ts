import { describe, expect, it } from 'vitest'
import { toDesiredSalary } from '../../../../src/domain/applicant/entity/desiredSalary.ts'

describe('toDesiredSalary', () => {
    it.each<[string, string]>([
        [' 4,500 만원 ', '4500'],
        ['5백만원', '500'],
        ['4천만원', '4000'],
        ['1억원', '10000'],
        ['1억 2천만원', '12000'],
    ])('금액 하나인 %s -> %s', (text, expected) => {
        expect(toDesiredSalary(text)).toBe(expected)
    })

    it.each([
        '만원',
        '1억만원',
        '4500만',
        '4천500만원',
        '45,00만원',
        '45.5만원',
        '1.5억원',
        '1억 12,000만원',
        '약 4,500만원',
        '4,500만원 (협의 가능)',
        '4,500만원 / 5,000만원',
        '99999999999999999999원',
    ])('모호하거나 금액 하나가 아닌 %s는 그대로 둔다', (text) => {
        expect(toDesiredSalary(text)).toBe(text)
    })
})
