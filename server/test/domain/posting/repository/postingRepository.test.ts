import { describe, expect, it } from 'vitest'
import { createTestContainer, insertPosting } from '../../../support/fakes.ts'

describe('postingRepository', () => {
    it('삭제된 공고와 공고_id가 빈 행은 빼고, 같은 공고_id는 첫 행만 쓴다', () => {
        const { cradle } = createTestContainer()
        insertPosting(cradle, { posting_id: 'P-1', title: '첫 행' })
        insertPosting(cradle, { posting_id: 'P-1', title: '둘째 행' })
        insertPosting(cradle, { posting_id: '', title: '번호 없음' })
        insertPosting(cradle, { posting_id: 'P-2', title: '삭제', deleted_at: '2026-12-20T00:00:00+09:00' })

        expect(cradle.postingRepository.findAll().map((posting) => posting.title)).toEqual(['첫 행'])
        expect(cradle.postingRepository.findById('P-2')).toBeNull()
    })
})
