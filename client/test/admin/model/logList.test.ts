import { describe, expect, it } from 'vitest'
import type { LogPage } from '../../../src/admin/model/logApi.ts'
import { appendPage, deleteAllMessage, pickDate, sumCounts } from '../../../src/admin/model/logList.ts'

const counts = { DEBUG: 1, INFO: 2, WARN: 3, ERROR: 4 }

const page = (message: string, values: Partial<LogPage> = {}): LogPage => ({
  logs: [{ time: '10:00:00', level: 'INFO', api: 'GET /me', message }],
  counts,
  next_before: null,
  has_unreadable: false,
  ...values,
})

describe('sumCounts', () => {
  it('모든 레벨의 건수를 더한다', () => {
    expect(sumCounts(counts)).toBe(10)
  })
})

describe('deleteAllMessage', () => {
  const warning = '로그가 있습니다. 모든 날짜의 로그를 지웁니다. 되돌릴 수 없습니다'

  it('첫 날짜와 마지막 날짜, 로그가 있는 날짜의 개수를 알린다', () => {
    // 중간에 빈 날이 있어도 목록에 있는 날짜만 센다
    expect(deleteAllMessage(['2026-12-24', '2026-12-01', '2026-11-24'])).toBe(
      `2026-11-24부터 2026-12-24까지 3일 치 ${warning}`,
    )
  })

  it('날짜가 하루뿐이면 그 날짜만 알린다', () => {
    expect(deleteAllMessage(['2026-12-24'])).toBe(`2026-12-24 하루 치 ${warning}`)
  })
})

describe('appendPage', () => {
  it('뒤에 붙이고, 건수와 이어 볼 순번은 새 응답을 따른다', () => {
    const newCounts = { ...counts, INFO: 3 }
    const joined = appendPage(page('새것', { next_before: 3 }), page('옛것', { counts: newCounts, next_before: 2 }))

    expect(joined.logs.map(({ message }) => message)).toEqual(['새것', '옛것'])
    expect(joined.counts).toEqual(newCounts)
    expect(joined.next_before).toBe(2)
  })

  it.each([
    [true, false],
    [false, true],
  ])('한 번이라도 읽을 수 없는 셀이 있었으면 알린다', (first, second) => {
    const joined = appendPage(page('a', { has_unreadable: first }), page('b', { has_unreadable: second }))

    expect(joined.has_unreadable).toBe(true)
  })
})

describe('pickDate', () => {
  const dates = ['2026-12-24', '2026-12-23']

  it.each([
    ['고른 날짜가 없으면 가장 최근 날짜', null, '2026-12-24'],
    ['고른 날짜가 남아 있으면 그대로', '2026-12-23', '2026-12-23'],
    ['고른 날짜가 사라졌으면 가장 최근 날짜', '2026-12-01', '2026-12-24'],
  ])('%s', (_name, selected, expected) => {
    expect(pickDate(dates, selected)).toBe(expected)
  })

  it('날짜가 없으면 null', () => {
    expect(pickDate([], '2026-12-24')).toBeNull()
  })
})
