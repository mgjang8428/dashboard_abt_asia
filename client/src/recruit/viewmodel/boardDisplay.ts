import {
  cardDaysText,
  isClosedPosting,
  koreanMonthDay,
  overdueText,
  postingCounts,
  roundText,
  salaryText,
  STAGE_LABELS,
  toColumns,
  waitingFor,
  type Moves,
} from '../model/board.ts'
import { isMemoChanged, MAX_LENGTHS } from '../model/applicantForm.ts'
import { teamText } from '../model/invitation.ts'
import type { Applicant, Board, PostingListItem } from '../model/postingApi.ts'

/** 화면에 그대로 보여줄 값을 만드는 순수 함수들. */

/** 공고 줄. */
export interface PostingRow {
  posting_id: string
  title: string
  status: string
  statusKind: 'open' | 'closed' | 'other'
  link: string | null
  can_view_applicants: boolean
  /** 단계별 인원 수. 받지 못한 공고는 비어 있다. */
  counts: ReturnType<typeof postingCounts>
  /** 오래 멈춘 카드가 없으면 null. */
  overdue: string | null
}

/** 지원자 카드. */
export interface Card {
  applicant_id: number
  stage: Applicant['stage']
  /** 이 지원자를 저장하는 중. 옮길 수 없다. */
  saving: boolean
  name: string
  round: string | null
  /** 여러 단계를 묶은 칸에서만 있다. */
  stageLabel: string | null
  daysText: string
  /** 기다리는 사람. 없으면 셋째 줄을 보여주지 않는다. */
  waiting: string | null
  overdue: boolean
}

export interface Column {
  stage: Applicant['stage']
  label: string
  description: string
  cards: Card[]
}

/** 보드 위의 면접관 이름. */
export interface InterviewerChip {
  key: string
  name: string
  /** `팀 · 파트`. 초대 정보를 받지 못하면 빈 문자열. */
  team: string
  /** 취소할 수 있는 초대의 번호. 관리자가 아니면 null. */
  invitationId: number | null
}

/** 상세 칸의 아이콘. */
export type IconName = 'career' | 'date' | 'email' | 'salary' | 'documents' | 'pdf' | 'link'

/** 새 탭에서 여는 서류. */
export interface DocumentLink {
  label: string
  icon: IconName
  url: string
}

/** 상세 칸의 한 항목. 보여줄 값이 없으면 "없음"으로 보여준다. */
export interface DetailItem {
  label: string
  icon: IconName
  value: string | null
  /** 서류 항목에만 있다. 열 수 있는 것만 담는다. */
  links?: DocumentLink[]
}

/** 메모. 저장하지 않은 초안이 있으면 입력 칸으로, 없으면 글로 보여준다. */
export interface Memo {
  value: string
  editing: boolean
  /** `12/24 수정`. 메모가 없거나 시각을 읽을 수 없으면 null. */
  updatedText: string | null
  maxLength: number
  /** 저장한 값과 같아 보낼 것이 없다. */
  unchanged: boolean
  error: string | null
}

export interface Detail {
  applicant_id: number
  stage: Applicant['stage']
  saving: boolean
  name: string
  /** 단계와 차수. */
  stageText: string
  /** 며칠째 칩. 응답에 값이 없으면 null. */
  days: { text: string; overdue: boolean } | null
  items: DetailItem[]
  /** 관리자에게만 있다. */
  memo: Memo | null
  /** 삭제하지 못한 이유. */
  deleteError: string | null
  /** 정보 수정 창에 채울 값. */
  applicant: Applicant
}

/** 단계를 고르는 칸의 항목. 보류와 불합격까지 8개다. */
export const STAGE_OPTIONS = (Object.keys(STAGE_LABELS) as Applicant['stage'][]).map((value) => ({
  value,
  label: STAGE_LABELS[value],
}))

function statusKind(status: string): PostingRow['statusKind'] {
  if (isClosedPosting(status)) return 'closed'
  return status.normalize('NFC').trim() === '진행' ? 'open' : 'other'
}

export function toPostingRow(posting: PostingListItem): PostingRow {
  const { posting_id, title, status, link, can_view_applicants } = posting
  return {
    posting_id,
    title,
    status,
    statusKind: statusKind(status),
    link,
    can_view_applicants,
    counts: postingCounts(posting.stage_counts),
    overdue: overdueText(posting.overdue_count),
  }
}

/** 저장 중인 이동과, 정보나 메모를 저장 중인 지원자. */
function toCard(
  applicant: Applicant,
  moves: Moves,
  savingIds: number[],
  waiting: string | null,
  stageLabel: string | null,
): Card {
  const moving = applicant.applicant_id in moves
  const saving = moving || savingIds.includes(applicant.applicant_id)
  return {
    applicant_id: applicant.applicant_id,
    stage: applicant.stage,
    saving,
    name: applicant.name,
    // 옮긴 뒤의 차수는 서버가 정하므로 저장하는 동안에는 보여주지 않는다
    round: moving ? null : roundText(applicant),
    stageLabel,
    daysText: cardDaysText(applicant),
    waiting,
    overdue: applicant.is_overdue ?? false,
  }
}

/** 6칸과 각 칸의 카드. */
export function toCardColumns(
  applicants: Applicant[],
  interviewers: string[],
  moves: Moves = {},
  savingIds: number[] = [],
): Column[] {
  return toColumns(applicants).map(({ stage, label, description, applicants: inStage }) => ({
    stage,
    label,
    description,
    cards: inStage.map((applicant) =>
      toCard(applicant, moves, savingIds, waitingFor(applicant, interviewers), null),
    ),
  }))
}

/** 보류와 불합격 카드. 어느 쪽인지 표시한다. */
export function toClosedCard(applicant: Applicant, moves: Moves = {}, savingIds: number[] = []): Card {
  return toCard(applicant, moves, savingIds, null, STAGE_LABELS[applicant.stage])
}

/** 관리자는 초대 정보로, 그 외에는 이름만으로 만든다. */
export function toInterviewerChips({ interviewers, invitations }: Board): InterviewerChip[] {
  if (!invitations) {
    return interviewers.map((name, index) => ({ key: `name-${index}`, name, team: '', invitationId: null }))
  }
  return invitations.map((invitation) => ({
    key: `invitation-${invitation.invitation_id}`,
    name: invitation.name,
    team: teamText(invitation),
    invitationId: invitation.invitation_id,
  }))
}

/** 상세 패널에 겹쳐 보일 저장 상태. */
export interface DetailState {
  /** 옮긴 것을 저장하는 중. 차수를 보여주지 않는다. */
  moving?: boolean
  /** 이 지원자를 저장하는 중. 주지 않으면 moving과 같다. */
  saving?: boolean
  /** 저장하지 않은 메모. */
  memoDraft?: string
  memoError?: string | null
  deleteError?: string | null
}

/** 상세 패널. 응답에 없는 값은 항목을 만들지 않는다. */
export function toDetail(
  applicant: Applicant,
  { moving = false, saving = moving, memoDraft, memoError = null, deleteError = null }: DetailState = {},
): Detail {
  const { days_in_stage, desired_salary, memo, email, resume_link, portfolio_link } = applicant
  const round = moving ? null : roundText(applicant)
  const items: DetailItem[] = [
    { label: '경력', icon: 'career', value: applicant.career_summary },
    { label: '지원일', icon: 'date', value: applicant.applied_on },
  ]
  if (email !== undefined) items.push({ label: '이메일', icon: 'email', value: email })
  if (desired_salary !== undefined) {
    items.push({ label: '희망 연봉', icon: 'salary', value: salaryText(desired_salary) })
  }
  const links: DocumentLink[] = []
  if (resume_link) links.push({ label: '이력서', icon: 'pdf', url: resume_link })
  if (portfolio_link) links.push({ label: '포트폴리오', icon: 'link', url: portfolio_link })
  items.push({ label: '서류', icon: 'documents', value: null, links })

  const stage = STAGE_LABELS[applicant.stage]
  const stageText = round ? `${stage} · ${round}` : stage
  return {
    applicant_id: applicant.applicant_id,
    stage: applicant.stage,
    saving,
    name: applicant.name,
    stageText,
    days:
      days_in_stage === undefined
        ? null
        : { text: cardDaysText(applicant), overdue: applicant.is_overdue ?? false },
    items,
    memo: memo === undefined ? null : toMemo(memo, applicant.memo_updated_at ?? '', memoDraft, memoError),
    deleteError,
    applicant,
  }
}

function toMemo(saved: string, savedAt: string, draft: string | undefined, error: string | null): Memo {
  const day = saved ? koreanMonthDay(savedAt) : null
  return {
    value: draft ?? saved,
    editing: draft !== undefined,
    updatedText: day && `${day} 수정`,
    maxLength: MAX_LENGTHS.memo,
    unchanged: draft === undefined || !isMemoChanged(draft, saved),
    error,
  }
}
