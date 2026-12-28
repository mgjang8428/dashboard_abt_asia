import type { Applicant, ApplicantStage, Board, PostingListItem, StageCounts } from './postingApi.ts'

/** 보드에 나란히 두는 칸. 보드의 순서대로 둔다. */
const COLUMNS: { stage: ApplicantStage; description: string }[] = [
  { stage: 'DOCUMENT', description: '관리자 차례' },
  { stage: 'INTERVIEW_REQUEST', description: '시간 잡는 중' },
  { stage: 'INTERVIEW_DONE', description: '면접관 차례' },
  { stage: 'EVALUATION', description: '최종 결정 대기' },
  { stage: 'OFFER', description: '지원자와 협의' },
  { stage: 'HIRED', description: '입사 준비' },
]

export const STAGE_LABELS: Record<ApplicantStage, string> = {
  DOCUMENT: '서류접수',
  INTERVIEW_REQUEST: '면접요청',
  INTERVIEW_DONE: '면접완료',
  EVALUATION: '평가',
  OFFER: '오퍼레터',
  HIRED: '입사확정',
  ON_HOLD: '보류',
  REJECTED: '불합격',
}

/** 공고 줄에 쓰는 짧은 단계 이름. 보드의 칸 순서대로 둔다. */
const SHORT_LABELS: [stage: keyof StageCounts, label: string][] = [
  ['DOCUMENT', '서류'],
  ['INTERVIEW_REQUEST', '면접요청'],
  ['INTERVIEW_DONE', '면접완료'],
  ['EVALUATION', '평가'],
  ['OFFER', '오퍼'],
  ['HIRED', '입사'],
]

/** 공고 줄의 단계별 인원 수. 인원 수를 받지 못한 공고는 비어 있다. */
export function postingCounts(counts: StageCounts | undefined) {
  return counts ? SHORT_LABELS.map(([stage, label]) => ({ stage, label, count: counts[stage] })) : []
}

/** 공고 줄의 주황 카드 수 문구. 없거나 0이면 null. */
export function overdueText(count: number | undefined): string | null {
  return count ? `오래 멈춤 ${count}` : null
}

export interface BoardColumn {
  stage: ApplicantStage
  label: string
  description: string
  applicants: Applicant[]
}

/** 지원자를 6칸으로 나눈다. 받은 순서를 유지한다. */
export function toColumns(applicants: Applicant[]): BoardColumn[] {
  return COLUMNS.map(({ stage, description }) => ({
    stage,
    label: STAGE_LABELS[stage],
    description,
    applicants: applicants.filter((applicant) => applicant.stage === stage),
  }))
}

/** 보드 아래 한 칸에 묶는 보류와 불합격. 받은 순서를 유지한다. */
export function closedApplicants(applicants: Applicant[]): Applicant[] {
  return applicants.filter(({ stage }) => stage === 'ON_HOLD' || stage === 'REJECTED')
}

export function daysLabel(days: number): string {
  return days === 0 ? '오늘' : `${days}일째`
}

/** 카드의 둘째 줄. 며칠째 값이 없는 것은 초대받은 일반이 보는 오퍼레터 단계다. */
export function cardDaysText({ days_in_stage }: Applicant): string {
  if (days_in_stage === undefined) return '오퍼레터 중'
  return days_in_stage === null ? '날짜 없음' : daysLabel(days_in_stage)
}

/** 차수는 면접요청과 면접완료에서만 1차부터 표시한다. */
export function roundText({ stage, interview_round }: Applicant): string | null {
  if (stage !== 'INTERVIEW_REQUEST' && stage !== 'INTERVIEW_DONE') return null
  return `${interview_round || 1}차`
}

/** 만원 단위의 희망 연봉. 숫자가 아니면 적힌 그대로 보여준다. */
export function salaryText(value: string): string {
  return /^\d+(\.\d+)?$/.test(value) ? `${Number(value).toLocaleString('ko-KR')}만원` : value
}

/** 시트의 시각을 한국 날짜 `12/24`로 바꾼다. `2026-12-24`로 시작하지 않거나 읽을 수 없으면 null. */
export function koreanMonthDay(value: string): string | null {
  const time = /^\d{4}-\d{2}-\d{2}/.test(value) ? Date.parse(value) : NaN
  if (Number.isNaN(time)) return null
  const korea = new Date(time + 9 * 60 * 60 * 1000)
  return `${korea.getUTCMonth() + 1}/${korea.getUTCDate()}`
}

/** 마감 공고에는 지원자를 등록할 수 없다. */
export function isClosedPosting(status: string): boolean {
  return status.normalize('NFC').trim() === '마감'
}

/** 서버의 순서(며칠째가 큰 순, 같으면 지원일이 빠른 순, 며칠째가 없으면 뒤)를 지켜 넣는다. */
export function insertApplicant(applicants: Applicant[], added: Applicant): Applicant[] {
  const days = added.days_in_stage ?? -1
  const index = applicants.findIndex((other) => {
    const otherDays = other.days_in_stage ?? -1
    return otherDays < days || (otherDays === days && other.applied_on > added.applied_on)
  })
  return applicants.toSpliced(index < 0 ? applicants.length : index, 0, added)
}

/** 저장 중인 이동. 지원자 번호마다 옮길 단계. */
export type Moves = Record<number, ApplicantStage>

/** 서버의 응답을 기다리지 않고 옮겨 보인다. 옮긴 날이므로 0일이고 주황이 아니다. */
export function applyMoves(applicants: Applicant[], moves: Moves): Applicant[] {
  return applicants
    .filter(({ applicant_id }) => applicant_id in moves)
    .reduce((moved, applicant) => {
      const stage = moves[applicant.applicant_id]
      const others = moved.filter((other) => other.applicant_id !== applicant.applicant_id)
      return insertApplicant(others, { ...applicant, stage, days_in_stage: 0, is_overdue: false })
    }, applicants)
}

/** 그 지원자를 서버가 돌려준 값으로 바꾸고 순서를 맞춘다. */
export function replaceApplicant(applicants: Applicant[], saved: Applicant): Applicant[] {
  return insertApplicant(applicants.filter(({ applicant_id }) => applicant_id !== saved.applicant_id), saved)
}

/** 한 명이 다른 단계로 갔을 때의 인원 수. 6칸에 없는 보류와 불합격은 세지 않는다. */
export function shiftCounts(counts: StageCounts, from: ApplicantStage, to: ApplicantStage): StageCounts {
  const shifted: Record<string, number> = { ...counts }
  if (from in shifted) shifted[from]--
  if (to in shifted) shifted[to]++
  return shifted as unknown as StageCounts
}

/** 보드의 지원자로 센 공고 줄의 인원 수와 주황 개수. */
export function countApplicants(applicants: Applicant[]): { stage_counts: StageCounts; overdue_count: number } {
  const count = (stage: ApplicantStage) => applicants.filter((applicant) => applicant.stage === stage).length
  return {
    stage_counts: Object.fromEntries(SHORT_LABELS.map(([stage]) => [stage, count(stage)])) as unknown as StageCounts,
    overdue_count: applicants.filter((applicant) => applicant.is_overdue).length,
  }
}

/** 그 공고 줄의 서류접수 인원을 하나 늘린다. */
export function withNewDocument(postings: PostingListItem[], postingId: string): PostingListItem[] {
  return postings.map((posting) => {
    const counts = posting.stage_counts
    if (posting.posting_id !== postingId || !counts) return posting
    return { ...posting, stage_counts: { ...counts, DOCUMENT: counts.DOCUMENT + 1 } }
  })
}

/** 그 공고 줄의 인원 수와 주황 개수를 보드의 지원자로 다시 센다. */
export function recount(postings: PostingListItem[], postingId: string, board: Board, moves: Moves): PostingListItem[] {
  return postings.map((posting) =>
    posting.posting_id === postingId
      ? { ...posting, ...countApplicants(applyMoves(board.applicants, moves)) }
      : posting,
  )
}

/** 그 공고 줄의 인원 수와 주황 개수를 지운다. */
export function withoutCounts(postings: PostingListItem[], postingId: string): PostingListItem[] {
  return postings.map((posting) => {
    if (posting.posting_id !== postingId) return posting
    const { stage_counts: _counts, overdue_count: _overdue, ...rest } = posting
    return rest
  })
}

/** 그 공고 줄에서 한 명을 다른 단계로 옮겨 센다. */
export function shiftRow(
  postings: PostingListItem[],
  postingId: string,
  from: ApplicantStage,
  to: ApplicantStage,
  overdue: number,
): PostingListItem[] {
  return postings.map((posting) => {
    const { stage_counts, overdue_count = 0 } = posting
    if (posting.posting_id !== postingId || !stage_counts) return posting
    return { ...posting, stage_counts: shiftCounts(stage_counts, from, to), overdue_count: overdue_count + overdue }
  })
}
