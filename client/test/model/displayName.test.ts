import { describe, expect, it } from 'vitest'
import { displayName, nameWithEmail } from '../../src/model/displayName.ts'

describe('displayName', () => {
  it('성명이 비면 이메일을 쓰고, 이메일을 두 번 쓰지 않는다', () => {
    expect(displayName('면접관A', 'a@example.com')).toBe('면접관A')
    expect(displayName('', 'a@example.com')).toBe('a@example.com')
    expect(nameWithEmail('면접관A', 'a@example.com')).toBe('면접관A(a@example.com)')
    expect(nameWithEmail('', 'a@example.com')).toBe('a@example.com')
  })
})
