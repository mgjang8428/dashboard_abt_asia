import type { Candidate, Candidates } from './invitationApi.ts'

/** 한 번에 보여주는 검색 결과의 수. */
export const MAX_RESULTS = 8

export interface CandidateSearch {
  /** recent: 검색어가 없어 최근에 초대한 사람, search: 이름이 맞는 사람 */
  kind: 'recent' | 'search'
  people: Candidate[]
  /** 맞는 사람이 더 있다. */
  more: boolean
}

const plain = (text: string) => text.normalize('NFC').toLowerCase()

export function searchCandidates({ candidates, recent_ids }: Candidates, query: string): CandidateSearch {
  const keyword = plain(query.trim())
  if (!keyword) {
    const people = recent_ids.flatMap((id) => candidates.filter((candidate) => candidate.employee_id === id))
    return { kind: 'recent', people, more: false }
  }
  const matched = candidates.filter(({ name }) => plain(name).includes(keyword))
  return { kind: 'search', people: matched.slice(0, MAX_RESULTS), more: matched.length > MAX_RESULTS }
}

/** `팀 · 파트`. 없는 쪽은 뺀다. */
export function teamText({ team, part }: { team: string; part: string }): string {
  return [team, part].filter(Boolean).join(' · ')
}
