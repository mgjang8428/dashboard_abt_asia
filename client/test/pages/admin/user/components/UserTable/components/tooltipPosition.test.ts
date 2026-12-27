import { describe, expect, it } from 'vitest'
import { placeTooltip } from '../../../../../../../src/pages/admin/user/components/UserTable/components/tooltipPosition.ts'

const viewport = { width: 400, height: 300 }
const tooltip = { width: 200, height: 60 }

describe('placeTooltip', () => {
  it('대상 아래에 왼쪽을 맞춰 놓는다', () => {
    expect(placeTooltip({ left: 50, top: 100, bottom: 120 }, tooltip, viewport)).toEqual({ left: 50, top: 124 })
  })

  it('화면 아래가 모자라면 대상 위에 놓는다', () => {
    expect(placeTooltip({ left: 50, top: 260, bottom: 280 }, tooltip, viewport)).toEqual({ left: 50, top: 196 })
  })

  it('좌우로 화면을 벗어나지 않는다', () => {
    expect(placeTooltip({ left: 380, top: 100, bottom: 120 }, tooltip, viewport).left).toBe(192)
    expect(placeTooltip({ left: -20, top: 100, bottom: 120 }, tooltip, viewport).left).toBe(8)
  })

  it('위아래 모두 모자라면 화면 위쪽 안에 둔다', () => {
    expect(placeTooltip({ left: 50, top: 30, bottom: 50 }, { width: 200, height: 280 }, viewport).top).toBe(8)
  })
})
