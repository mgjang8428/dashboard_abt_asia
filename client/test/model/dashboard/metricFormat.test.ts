import { describe, expect, it } from 'vitest'
import { formatBaseMonth, formatCount } from '../../../src/model/dashboard/metricFormat.ts'

describe('metricFormat', () => {
  it('세 자리마다 쉼표를 넣는다', () => {
    expect([0, 100, 1234, 1234567].map(formatCount)).toEqual(['0', '100', '1,234', '1,234,567'])
  })

  it('기준월을 년과 월로 바꾼다', () => {
    expect(formatBaseMonth('2026-11')).toBe('2026년 11월')
    expect(formatBaseMonth('2027-01')).toBe('2027년 1월')
  })
})
