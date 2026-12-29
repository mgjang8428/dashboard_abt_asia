import { describe, expect, it } from 'vitest'
import { isEmail, searchCandidates } from '../../../src/model/recruit/invitation.ts'

describe('isEmail', () => {
  it('앞뒤 공백과 대문자가 있어도 이메일이다', () => {
    expect(isEmail(' A@Example.com ')).toBe(true)
  })

  it.each(['', 'abc', 'a@b', 'a b@example.com'])('"%s"는 이메일이 아니다', (value) => {
    expect(isEmail(value)).toBe(false)
  })
})

describe('searchCandidates', () => {
  const person = (name: string, email: string) => ({ name, email })
  const people = [
    person('김하늘', 'sky@example.com'),
    person('', 'blank@example.com'),
    person('Compton', 'x@corp.net'),
  ]
  const names = (query: string, invited: string[] = [], list = people) =>
    searchCandidates(list, query, invited).map(({ name, email }) => name || email)

  it('두 글자부터 이름의 가운데 글자와 이메일로 찾고, 대소문자를 구분하지 않는다', () => {
    expect(names('하')).toEqual([])
    expect(names(' 하 ')).toEqual([])
    expect(names('하늘')).toEqual(['김하늘'])
    expect(names('SKY')).toEqual(['김하늘'])
  })

  it('@를 적기 전에는 @ 앞부분에서만 찾고, 적으면 이메일 전체에서 찾는다', () => {
    expect(names('com')).toEqual(['Compton'])
    expect(names('y@ex')).toEqual(['김하늘'])
  })

  it('이미 초대된 사람은 뺀다', () => {
    expect(names('하늘', ['sky@example.com'])).toEqual([])
  })

  it('이름 가나다순(같으면 이메일순), 성명이 빈 사람은 뒤에 이메일순으로 5명까지다', () => {
    const list = [
      person('', 'aa0@example.com'),
      person('다', 'aa1@example.com'),
      person('나', 'aa3@example.com'),
      person('나', 'aa2@example.com'),
    ]
    expect(names('aa', [], list)).toEqual(['나', '나', '다', 'aa0@example.com'])
    expect(searchCandidates(list, 'aa', [])[0].email).toBe('aa2@example.com')
    const more = [...list, person('가', 'aa4@example.com'), person('라', 'aa5@example.com')]
    expect(names('aa', [], more)).toEqual(['가', '나', '나', '다', '라'])
  })
})
