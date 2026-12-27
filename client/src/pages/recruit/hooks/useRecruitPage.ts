import { useEffect } from 'react'
import { useRecruitStore } from '../../../store/recruit/recruitStore.ts'
import { toPostingRow } from './boardDisplay.ts'

/** 채용 공고 화면의 목록 상태와 동작. 화면을 열면 불러오고, 떠나면 지원자 정보를 지운다. */
export function useRecruitPage() {
  const listState = useRecruitStore((s) => s.listState)
  const listError = useRecruitStore((s) => s.listError)
  const postings = useRecruitStore((s) => s.postings)
  const expandedId = useRecruitStore((s) => s.expandedId)

  useEffect(() => {
    void useRecruitStore.getState().open()
    return () => useRecruitStore.getState().leave()
  }, [])

  const rows = postings.map(toPostingRow)

  return {
    listState,
    listError,
    postings: rows,
    expandedId,
    expanded: rows.find((posting) => posting.posting_id === expandedId),
    refresh: () => void useRecruitStore.getState().open(),
    togglePosting: (postingId: string) => void useRecruitStore.getState().togglePosting(postingId),
  }
}
