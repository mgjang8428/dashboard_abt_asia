import { describe, expect, it } from 'vitest'
import { searchCandidates, teamText } from '../../../src/recruit/model/invitation.ts'

const person = (employee_id: number, name: string) => ({ employee_id, name, team: '운영', part: '' })
const data = {
  candidates: [...Array.from({ length: 10 }, (_, index) => person(index + 1, `김가짜${index + 1}`)), person(11, '박모의')],
  recent_ids: [11, 3],
}
const ids = (query: string) => searchCandidates(data, query).people.map((found) => found.employee_id)

describe('searchCandidates', () => {
  it('검색어가 없거나 빈칸뿐이면 최근 초대만 받은 순서로 나온다', () => {
    expect(searchCandidates(data, '')).toMatchObject({ kind: 'recent', more: false })
    expect(ids('  ')).toEqual([11, 3])
  })

  it('이름에 글자가 들어간 사람이 최대 8명 나오고, 더 있으면 알린다', () => {
    expect(ids('가짜')).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(searchCandidates(data, '가짜').more).toBe(true)
    expect(ids(' 모의 ')).toEqual([11])
    expect(searchCandidates(data, '모의').more).toBe(false)
    expect(ids('없음')).toEqual([])
  })

  it('최근 초대 중 목록에 없는 번호는 빼고, 풀어 쓴 한글도 찾는다', () => {
    expect(searchCandidates({ ...data, recent_ids: [99, 3] }, '').people).toHaveLength(1)
    expect(ids('모의'.normalize('NFD'))).toEqual([11])
  })

  it('팀과 파트 중 없는 쪽은 뺀다', () => {
    expect(teamText({ team: '운영', part: '물류' })).toBe('운영 · 물류')
    expect(teamText({ team: '', part: '물류' })).toBe('물류')
  })
})
