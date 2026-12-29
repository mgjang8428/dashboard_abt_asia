import type { Candidate } from './invitationApi.ts'

/** 서버가 계정의 메일에 쓰는 형식 검사와 같다. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

export function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim().toLowerCase())
}

/** 추천할 사람을 찾을 만큼 적었는지. */
export function isSearchable(query: string): boolean {
  return query.trim().length >= 2
}

/**
 * 이름이나 이메일에 적은 글자가 들어 있는 사람을 5명까지 찾는다. 이미 초대된 사람은 뺀다.
 * @를 적기 전에는 이메일의 @ 앞부분에서만 찾는다.
 * 이름 가나다순이고, 성명이 빈 사람은 뒤에 이메일순으로 둔다.
 */
export function searchCandidates(candidates: Candidate[], query: string, invitedEmails: string[]): Candidate[] {
  if (!isSearchable(query)) return []
  const text = query.trim().toLowerCase()
  const invited = new Set(invitedEmails)
  return candidates
    .filter(({ name, email }) => {
      const target = text.includes('@') ? email : email.split('@')[0]
      return !invited.has(email) && (name.toLowerCase().includes(text) || target.toLowerCase().includes(text))
    })
    .sort(
      (a, b) =>
        Number(!a.name) - Number(!b.name) || a.name.localeCompare(b.name, 'ko') || a.email.localeCompare(b.email),
    )
    .slice(0, 5)
}
