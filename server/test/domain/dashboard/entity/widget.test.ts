import { describe, expect, it } from 'vitest'
import { Widget } from '../../../../src/domain/dashboard/entity/widget.ts'

const AT = '2026-12-30T10:00:00+09:00'
const LATER = '2026-12-30T11:00:00+09:00'

const INVALID_TITLES: [string, string][] = [
    ['', '제목은 필수입니다'],
    ['   ', '제목은 필수입니다'],
    ['가'.repeat(51), '제목은 50자까지 적을 수 있습니다'],
    ['월별\n인원', '제목은 한 줄로 적어야 합니다'],
    ['월별\r인원', '제목은 한 줄로 적어야 합니다'],
    [' =SUM(A1)', "'='로 시작하는 값은 적을 수 없습니다"],
]

describe('Widget', () => {
    it('앞뒤 공백을 지운 제목으로 만들고, 등록시각과 수정시각이 같다', () => {
        const widget = Widget.create('  월별 인원 ', 'hires', AT)

        expect(widget).toMatchObject({ widget_id: null, title: '월별 인원', metric_id: 'hires', created_at: AT, updated_at: AT, deleted_at: '' })
        expect(widget.isActive()).toBe(true)
    })

    it('50자는 만들 수 있다', () => {
        expect(Widget.create('가'.repeat(50), '', AT).title).toHaveLength(50)
    })

    it.each(INVALID_TITLES)('제목 %j은 만들거나 바꿀 수 없다', (title, message) => {
        const widget = Widget.create('월별 인원', '', AT)

        expect(() => Widget.create(title, '', AT)).toThrow(message)
        expect(() => widget.update(title, '', LATER)).toThrow(message)
        expect(widget).toMatchObject({ title: '월별 인원', updated_at: AT })
    })

    it('제목을 바꾸면 수정시각도 바꾼다', () => {
        const widget = Widget.create('월별 인원', '', AT)

        expect(widget.update(' 퇴사율 ', '', LATER)).toBe(true)
        expect(widget).toMatchObject({ title: '퇴사율', created_at: AT, updated_at: LATER })
    })

    it('공백만 다른 제목이고 지표가 같으면 바꾸지 않는다', () => {
        const widget = Widget.create('월별 인원', '', AT)

        expect(widget.update('  월별 인원  ', '', LATER)).toBe(false)
        expect(widget.updated_at).toBe(AT)
    })

    it('지표만 바꿔도 수정시각을 바꾸고, 고르지 않음으로 되돌릴 수 있다', () => {
        const widget = Widget.create('월별 인원', '', AT)

        expect(widget.update('월별 인원', 'hires', LATER)).toBe(true)
        expect(widget).toMatchObject({ title: '월별 인원', metric_id: 'hires', updated_at: LATER })
        expect(widget.update('월별 인원', '', AT)).toBe(true)
        expect(widget).toMatchObject({ metric_id: '', updated_at: AT })
    })

    it('삭제하면 삭제시각만 적는다', () => {
        const widget = Widget.create('월별 인원', '', AT)
        widget.softDelete(LATER)

        expect(widget).toMatchObject({ updated_at: AT, deleted_at: LATER })
        expect(widget.isActive()).toBe(false)
    })
})
