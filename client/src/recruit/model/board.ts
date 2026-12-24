import type { Applicant, ApplicantStage, StageCounts } from './postingApi.ts'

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

/** 카드의 둘째 줄. 며칠째 값이 없는 것은 면접관이 보는 오퍼레터 단계다. */
export function cardDaysText({ days_in_stage }: Applicant): string {
  if (days_in_stage === undefined) return '오퍼레터 중'
  return days_in_stage === null ? '날짜 없음' : daysLabel(days_in_stage)
}

/** 2차부터 표시한다. */
export function roundText({ interview_round }: Applicant): string | null {
  return interview_round >= 2 ? `${interview_round}차` : null
}

/** 지금 기다리는 사람. 정할 근거가 없는 단계는 null. */
export function waitingFor({ stage }: Applicant, interviewers: string[]): string | null {
  if (stage === 'DOCUMENT') return '관리자'
  if (stage === 'INTERVIEW_DONE') return interviewers.length > 0 ? interviewers.join(', ') : '면접관 미지정'
  return null
}
