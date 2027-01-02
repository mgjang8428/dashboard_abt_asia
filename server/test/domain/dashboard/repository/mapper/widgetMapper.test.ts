import { describe, expect, it } from 'vitest'
import { WIDGET_HEADERS, WidgetMapper } from '../../../../../src/domain/dashboard/repository/mapper/widgetMapper.ts'

const RECORD = {
    칸_id: '1',
    제목: '월별 인원',
    등록시각: '2026-12-30T10:00:00+09:00',
    수정시각: '2026-12-30T11:00:00+09:00',
    삭제시각: '',
    지표: 'hires',
}

describe('WidgetMapper', () => {
    const mapper = new WidgetMapper()

    it('헤더는 명세의 순서다', () => {
        expect(WIDGET_HEADERS).toEqual(['칸_id', '제목', '등록시각', '수정시각', '삭제시각', '지표'])
    })

    it('시트 행과 칸을 서로 바꾼다', () => {
        const widget = mapper.toEntity(RECORD)

        expect(widget.widget_id).toBe(1)
        expect(mapper.toRecord(widget)).toEqual(RECORD)
    })

    it('지표 칸이 비어 있으면 빈 문자열이다', () => {
        expect(mapper.toEntity({ ...RECORD, 지표: '' }).metric_id).toBe('')
    })

    it.each(['', '가'])('번호가 %j이면 읽을 수 없다', (칸_id) => {
        expect(() => mapper.toEntity({ ...RECORD, 칸_id })).toThrow('칸_id')
    })
})
