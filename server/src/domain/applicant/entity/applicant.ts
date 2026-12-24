import { formatDateTime } from '../../../common/dateTime.ts'
import type { Fields } from '../../../common/fields.ts'

export type ApplicantStage =
    | 'DOCUMENT'
    | 'INTERVIEW_REQUEST'
    | 'INTERVIEW_DONE'
    | 'EVALUATION'
    | 'OFFER'
    | 'HIRED'
    | 'ON_HOLD'
    | 'REJECTED'

/** 보드의 6칸에 해당하는 단계. 보류와 불합격은 아니다. */
export const BOARD_STAGES = [
    'DOCUMENT',
    'INTERVIEW_REQUEST',
    'INTERVIEW_DONE',
    'EVALUATION',
    'OFFER',
    'HIRED',
] as const satisfies readonly ApplicantStage[]

export type BoardStage = typeof BOARD_STAGES[number]

/** 단계별 기준일. 이 날수를 넘으면 늦은 것으로 본다. 없는 단계는 기준이 없다. */
const OVERDUE_LIMITS: Partial<Record<ApplicantStage, number>> = {
    DOCUMENT: 2,
    INTERVIEW_REQUEST: 3,
    INTERVIEW_DONE: 7,
}

const DAY_MS = 24 * 60 * 60 * 1000

/** `YYYY-MM-DD`, 뒤에 시각과 시간대가 붙을 수 있다. */
const DATE_TIME_PATTERN = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:?\d{2})?)?$/

/** 링크로 보내도 되는 주소. `javascript:` 같은 주소가 화면에서 실행되지 않게 한다. */
const WEB_LINK_PATTERN = /^https?:\/\//i

/** 지원자. 1단계에서는 읽기만 한다. */
export class Applicant {
    readonly applicant_id: number
    name: string
    posting_id: string
    applied_on: string
    /** 알 수 없는 값이면 null. */
    stage: ApplicantStage | null
    /** 지금 단계로 옮긴 시각. */
    stage_changed_at: string
    interview_round: number
    career_summary: string
    portfolio_link: string
    resume_link: string
    /** 희망 연봉. 민감한 값. */
    desired_salary: string
    /** 한 줄 메모. 민감한 값. */
    memo: string
    memo_updated_at: string
    readonly created_at: string
    updated_at: string
    deleted_at: string

    constructor(fields: Fields<Applicant>) {
        this.applicant_id = fields.applicant_id
        this.name = fields.name
        this.posting_id = fields.posting_id
        this.applied_on = fields.applied_on
        this.stage = fields.stage
        this.stage_changed_at = fields.stage_changed_at
        this.interview_round = fields.interview_round
        this.career_summary = fields.career_summary
        this.portfolio_link = fields.portfolio_link
        this.resume_link = fields.resume_link
        this.desired_salary = fields.desired_salary
        this.memo = fields.memo
        this.memo_updated_at = fields.memo_updated_at
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 삭제되지 않은 지원자인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }

    /**
     * 지금 단계로 옮긴 지 며칠째인지. 시각은 보지 않고 한국 날짜의 차이를 센다.
     * 옮긴 시각을 읽을 수 없으면 null, 미래 날짜면 0이다.
     */
    daysInStage(today: Date): number | null {
        const changedOn = toKoreanDate(this.stage_changed_at)
        if (changedOn === null) {
            return null
        }
        const days = (Date.parse(formatDateTime(today).slice(0, 10)) - Date.parse(changedOn)) / DAY_MS
        return Math.max(days, 0)
    }

    /** 단계의 기준일을 넘었는지 확인한다. */
    isOverdue(today: Date): boolean {
        const limit = this.stage === null ? undefined : OVERDUE_LIMITS[this.stage]
        const days = this.daysInStage(today)
        return limit !== undefined && days !== null && days > limit
    }

    /** 화면에 보낼 포트폴리오 주소. 웹 주소가 아니면 null. */
    portfolioWebLink(): string | null {
        return toWebLink(this.portfolio_link)
    }

    /** 화면에 보낼 이력서 주소. 웹 주소가 아니면 null. */
    resumeWebLink(): string | null {
        return toWebLink(this.resume_link)
    }
}

/** 시각 문자열의 한국 날짜 `YYYY-MM-DD`. 시간대가 없으면 한국 시각으로 본다. 날짜로 읽을 수 없으면 null. */
function toKoreanDate(value: string): string | null {
    const match = DATE_TIME_PATTERN.exec(value)
    if (!match) {
        return null
    }
    const [, date, time, zone] = match
    // 2026-02-30처럼 없는 날짜는 다른 날짜로 넘어가므로 다시 비교한다
    const parsed = new Date(`${date}T00:00:00Z`)
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
        return null
    }
    if (!zone) {
        return date
    }
    const moment = new Date(`${date}T${time}${zone}`)
    return Number.isNaN(moment.getTime()) ? null : formatDateTime(moment).slice(0, 10)
}

function toWebLink(link: string): string | null {
    return WEB_LINK_PATTERN.test(link) ? link : null
}
