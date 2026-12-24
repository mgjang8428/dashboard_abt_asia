import { describe, expect, it } from 'vitest'
import { SESSION_HEADERS, SessionMapper } from '../../../../../src/domain/auth/repository/mapper/sessionMapper.ts'

describe('SessionMapper', () => {
    it('시트 행을 세션으로 바꿨다가 되돌리면 같고, 헤더와 열이 일치한다', () => {
        const mapper = new SessionMapper()
        const record = Object.fromEntries(SESSION_HEADERS.map((header, index) => [header, String(index + 1)]))

        expect(mapper.toRecord(mapper.toEntity(record))).toEqual(record)
        expect({ ...mapper.toEntity(record) }).toEqual({
            session_id: 1, account_id: 2, session_key: '3', token_hash: '4', previous_hash: '5', rotated_at: '6', created_at: '7', expires_at: '8',
        })
        expect(SESSION_HEADERS).toEqual(['세션_id', '계정_id', '세션키', '토큰해시', '이전해시', '순환시각', '생성시각', '만료시각'])
    })
})
