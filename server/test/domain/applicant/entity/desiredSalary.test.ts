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
        '4,500만원 / 협의',
        '월 300만원',
        '시급 12,000원',
        '99999999999999999999원',
    ])('모호하거나 금액 하나가 아닌 %s는 그대로 둔다', (text) => {
        expect(toDesiredSalary(text)).toBe(text)
    })

    it.each([
        '현 연봉 4,000만원, 희망 4,500만원',
        '현  연봉 4,000만원, 희망 4,500만원',
        '최종연봉 4,000 / 희망 4,500',
        '종전 4,000만원에서 협의',
        '전 직장 4,000만원, 희망 4,500만원',
        '4,000만원 / 4,500만원',
        '4,000/4,500',
    ])('희망 연봉이 아닌 금액이 섞였을 수 있는 %s는 비운다', (text) => {
        expect(toDesiredSalary(text)).toBeNull()
    })

    it('자모가 나뉜 한글도 같게 본다', () => {
        expect(toDesiredSalary('4,500만원'.normalize('NFD'))).toBe('4500')
        expect(toDesiredSalary('현재 4,000만원 / 희망 4,500만원'.normalize('NFD'))).toBeNull()
    })

    it.each([`1억${' '.repeat(5000)}x`, '1'.repeat(5000), `1/${'x'.repeat(5000)}`])('긴 글도 오래 걸리지 않는다', (text) => {
        const startedAt = performance.now()

        expect(toDesiredSalary(text)).toBe(text)
        expect(performance.now() - startedAt).toBeLessThan(500)
    })
})
