import { describe, expect, it } from 'vitest'
import { visibleMenus } from '../../../src/main/model/menu.ts'

describe('visibleMenus', () => {
  it.each([
    ['둘 다', ['dashboard', 'recruit'], ['recruit', 'dashboard']],
    ['하나', ['dashboard'], ['dashboard']],
    ['모르는 이름', ['admin', 'recruit', 'unknown'], ['recruit']],
    ['없음', [], []],
  ])('%s: menus에 있는 탭만 정해진 순서로 돌려준다', (_name, keys, expected) => {
    expect(visibleMenus(keys).map(({ key }) => key)).toEqual(expected)
  })
})
