import { describe, expect, it } from 'vitest'
import { SYNC_RUN_HEADERS, SyncRunMapper } from '../../../../../src/domain/sync/repository/mapper/syncRunMapper.ts'
import { SYNC_LOG_HEADERS, SyncLogMapper } from '../../../../../src/domain/sync/repository/mapper/syncLogMapper.ts'

describe('syncRunMapper, syncLogMapper', () => {
    it('실행 기록의 각 열을 읽고 되돌리면 같다', () => {
        const mapper = new SyncRunMapper()
        const record = {
            실행_id: '1', 종류: 'employee', 결과: 'SUCCESS', 추가: '2', 수정: '3', 삭제: '4', 복구: '5', 건너뜀: '6', 중복: '7',
            메시지: '메모', 시작시각: '시작', 종료시각: '끝',
        }

        expect(mapper.toRecord(mapper.toEntity(record))).toEqual(record)
        expect(SYNC_RUN_HEADERS).toEqual(Object.keys(record))
    })

    it('로그의 각 열을 읽고 되돌리면 같다', () => {
        const mapper = new SyncLogMapper()
        const record = { 실행_id: '1', 레벨: 'WARN', 사번: '001', 내용: '내용', 등록시각: '시각' }

        expect(mapper.toRecord(mapper.toEntity(record))).toEqual(record)
        expect(SYNC_LOG_HEADERS).toEqual(Object.keys(record))
    })
})
