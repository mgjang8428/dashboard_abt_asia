import { describe, expect, it } from 'vitest'
import { isEmail } from '../../../src/model/recruit/invitation.ts'

describe('isEmail', () => {
  it('앞뒤 공백과 대문자가 있어도 이메일이다', () => {
    expect(isEmail(' A@Example.com ')).toBe(true)
  })

  it.each(['', 'abc', 'a@b', 'a b@example.com'])('"%s"는 이메일이 아니다', (value) => {
    expect(isEmail(value)).toBe(false)
  })
})
