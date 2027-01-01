import type { Applicant, Board, Posting } from './postingApi.ts'

/** 지원자와 지원한 공고. */
export interface PostedApplicant {
  applicant: Applicant
  posting: Posting
}

/** 지난 불합격자와 불합격한 공고. */
export interface PastApplicant extends PostedApplicant {
  /** 이 사람을 이 공고에 추가한 카드. 추가하지 않았으면 null. */
  added: Applicant | null
}

function toPosted(boards: Board[]): PostedApplicant[] {
  return boards.flatMap(({ posting, applicants }) => applicants.map((applicant) => ({ applicant, posting })))
}

/** 번호로 찾는다. 삭제됐거나 받지 않은 지원자면 null. */
export function findPosted(boards: Board[], applicantId: number): PostedApplicant | null {
  return toPosted(boards).find(({ applicant }) => applicant.applicant_id === applicantId) ?? null
}

/**
 * 원래 지원자를 따라간 끝의 번호. 이 번호가 같으면 같은 사람이다.
 * 삭제된 지원자에서는 그 번호에서 멈춘다.
 */
function personResolver(boards: Board[]): (applicantId: number) => number {
  const sources = new Map(
    toPosted(boards).map(({ applicant }) => [applicant.applicant_id, applicant.source_applicant_id]),
  )
  return (applicantId) => {
    const path: number[] = []
    let current = applicantId
    while (!path.includes(current)) {
      path.push(current)
      const source = sources.get(current)
      if (!source) return current
      current = source
    }
    // 번호가 돌고 돌면 어디서 시작해도 같은 값이 되게 가장 작은 번호를 쓴다
    return Math.min(...path.slice(path.indexOf(current)))
  }
}

/** 불합격한 날이 최근인 순. 날짜가 같으면 번호가 큰 순, 날짜를 읽을 수 없으면 맨 뒤다. */
function byRecent({ applicant: a }: PostedApplicant, { applicant: b }: PostedApplicant): number {
  const days = (applicant: Applicant) => applicant.days_in_stage ?? Number.MAX_SAFE_INTEGER
  return days(a) - days(b) || b.applicant_id - a.applicant_id
}

/**
 * 다른 공고의 불합격자. 같은 사람은 가장 최근 것 하나만 남긴다.
 * 이 공고에 추가한 사람은 남기고, 추가한 것이 아니라 처음부터 이 공고에 있는 사람은 뺀다.
 * boards에는 모든 공고의 보드를 넘긴다.
 */
export function findPastApplicants(boards: Board[], postingId: string): PastApplicant[] {
  const personOf = personResolver(boards)
  const here = boards.find((board) => board.posting.posting_id === postingId)?.applicants ?? []
  const seen = new Set<number>()

  return toPosted(boards)
    .filter(({ applicant, posting }) => posting.posting_id !== postingId && applicant.stage === 'REJECTED')
    .sort(byRecent)
    .flatMap((past) => {
      const person = personOf(past.applicant.applicant_id)
      if (seen.has(person)) return []
      seen.add(person)
      const cards = here.filter((card) => personOf(card.applicant_id) === person)
      const added = cards.filter((card) => card.source_applicant_id)
      if (cards.length > 0 && added.length === 0) return []
      // 여러 장이면 취소할 수 있는 서류 접수의 카드를 먼저 쓴다
      return [{ ...past, added: added.find((card) => card.stage === 'DOCUMENT') ?? added[0] ?? null }]
    })
}
