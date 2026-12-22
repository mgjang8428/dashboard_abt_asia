import { describe, expect, it } from 'vitest'
import { SESSION_HEADERS, SessionMapper } from '../../../../../src/domain/auth/repository/mapper/sessionMapper.ts'

describe('SessionMapper', () => {
    it('시트 행을 세션으로 바꿨다가 되돌리면 같고, 헤더와 열이 일치한다', () => {
        const mapper = new SessionMapper()
        const record = Object.fromEntries(SESSION_HEADERS.map((header, index) => [header, String(index + 1)]))

        expect(mapper.toRecord(mapper.toEntity(record))).toEqual(record)
        expect(mapper.toEntity(record)).toMatchObject({ session_num: 1, account_num: 2, session_key: '3', token_hash: '4' })
    })
})
