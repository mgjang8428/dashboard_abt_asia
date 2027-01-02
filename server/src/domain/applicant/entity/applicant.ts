import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError } from '../../../common/errors.ts'
import type { Fields } from '../../../common/fields.ts'

export const APPLICANT_STAGES = [
    'REJECTED',
    'DOCUMENT',
    'INTERVIEW_REQUEST',
    'INTERVIEW_DONE',
    'ONBOARDING',
] as const

export type ApplicantStage = typeof APPLICANT_STAGES[number]

/** 공고 목록에서 인원 수를 세는 단계. 보드의 5칸에서 불합격을 뺀 4칸이다. */
export const BOARD_STAGES = [
    'DOCUMENT',
    'INTERVIEW_REQUEST',
    'INTERVIEW_DONE',
    'ONBOARDING',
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

/** `이름@도메인`. 앞에 이름, 뒤에 점이 있는 도메인이 있는지만 본다. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

/** 새로 적는 링크는 `https://`만 받는다. */
const NEW_LINK_PATTERN = /^https:\/\//i

const MAX_SALARY = 100_000

const MAX_SKILL_LENGTH = 50

const MAX_SKILLS = 30

/** 숫자와 소수점만 있는 희망 연봉은 금액(만원)으로 보고, 그 밖의 값은 글로 본다. */
const NUMERIC_SALARY_PATTERN = /^[\d.]+$/

/** 화면에서 적는 값. */
const PROFILE_FIELDS = [
    'name',
    'applied_on',
    'email',
    'phone',
    'career_summary',
    'resume_link',
    'portfolio_link',
    'desired_salary',
    'memo',
] as const

export type ApplicantProfile = Record<typeof PROFILE_FIELDS[number], string>

/** 고칠 수 있는 값. 고치는 것만 담는다. */
export type ApplicantChanges = Partial<ApplicantProfile & { skills: string[] }>

/** 지원자. */
export class Applicant {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly applicant_id: number | null
    name: string
    posting_id: string
    applied_on: string
    /** 알 수 없는 값이면 null. */
    stage: ApplicantStage | null
    /** 지금 단계로 옮긴 시각. */
    stage_changed_at: string
    /** 시트에 적힌 면접 차수. 비었거나 차수가 아니면 null. */
    interview_round: number | null
    /** 민감한 값. */
    email: string
    /** 전화번호. 민감한 값. 적지 않은 기존 행은 빈 문자열. */
    phone: string
    /** 스킬. 등록할 때 적는다. 없으면 빈 배열. */
    skills: string[]
    /** 재추천으로 추가할 때 고른 불합격 지원자의 번호. 직접 등록했으면 null. */
    readonly source_applicant_id: number | null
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
        this.email = fields.email
        this.phone = fields.phone
        this.skills = fields.skills
        this.source_applicant_id = fields.source_applicant_id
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

    /**
     * 서류접수에서 시작하는 새 지원자를 만든다. 값의 앞뒤 공백을 지우고, 규칙에 어긋난 값이 있으면 에러를 낸다.
     * 에러 메시지에는 적은 값을 넣지 않는다.
     */
    static create(posting_id: string, profile: ApplicantProfile, skills: string[], at: string): Applicant {
        const values = normalizeProfile(profile)
        assertProfile(values, at.slice(0, 10))
        assertContacts(values)
        const cleanedSkills = uniqueSkills(skills)
        assertSkills(cleanedSkills)
        return new Applicant({
            ...values,
            skills: cleanedSkills,
            source_applicant_id: null,
            applicant_id: null,
            posting_id,
            stage: 'DOCUMENT',
            stage_changed_at: at,
            interview_round: null,
            memo_updated_at: values.memo === '' ? '' : at,
            created_at: at,
            updated_at: at,
            deleted_at: '',
        })
    }

    /**
     * 지난 지원자를 공고에 추가하는 새 지원자를 만든다. 서류접수에서 시작하고 지원일은 추가한 날이다.
     * 값은 등록 규칙에 맞지 않거나 비어 있어도 그대로 복사하고, '='로 시작하는 값만 거부한다.
     */
    static recommend(source: Applicant, posting_id: string, at: string): Applicant {
        const copied = {
            name: source.name,
            email: source.email,
            phone: source.phone,
            career_summary: source.career_summary,
            resume_link: source.resume_link,
            portfolio_link: source.portfolio_link,
        }
        assertNotFormula([...Object.values(copied), ...source.skills])
        return new Applicant({
            ...copied,
            skills: [...source.skills],
            source_applicant_id: source.applicant_id,
            applicant_id: null,
            posting_id,
            applied_on: at.slice(0, 10),
            stage: 'DOCUMENT',
            stage_changed_at: at,
            interview_round: null,
            desired_salary: '',
            memo: '',
            memo_updated_at: '',
            created_at: at,
            updated_at: at,
            deleted_at: '',
        })
    }

    /**
     * 값 하나를 저장할 모양으로 정리해 돌려준다. 규칙에 어긋나 저장할 수 없으면 null.
     * 지원일은 오늘 날짜가 필요해 받지 않는다.
     */
    static acceptValue(field: Exclude<keyof ApplicantProfile, 'applied_on'>, value: string): string | null {
        const normalized = normalizeValue(field, value)
        try {
            assertProfile({ [field]: normalized }, '')
        } catch (error) {
            if (error instanceof DomainError) {
                return null
            }
            throw error
        }
        return normalized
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

    /**
     * 단계를 옮기고 옮긴 시각, 면접 차수, 수정 시각을 바꾼다. 이미 그 단계면 그대로 두고 false를 반환한다.
     * 다른 값이 등록 규칙에 맞지 않아도 옮길 수 있다.
     * historyRound는 이력에 남은 가장 최근 차수로, 지금 차수가 비어 있을 때 쓴다.
     */
    moveTo(stage: ApplicantStage, historyRound: number | null, at: string): boolean {
        if (this.stage === stage) {
            return false
        }
        this.interview_round = nextInterviewRound(this.stage, stage, this.interview_round ?? historyRound)
        this.stage = stage
        this.stage_changed_at = at
        this.updated_at = at
        return true
    }

    /**
     * 적은 값 중 앞뒤 공백과 줄바꿈을 정리해도 시트와 다른 것만 바꾸고, 바꾼 값의 이름을 반환한다.
     * 적지 않은 값은 그대로 두고, 규칙도 바뀌는 값만 확인한다. 빈 문자열은 값을 지운다.
     * 스킬은 정리한 목록이 지금과 다를 때만 바꾼다.
     * 메모 말고 바뀌는 값이 있으면 고친 결과에 이메일과 전화번호가 있어야 한다.
     * 바뀐 것이 없으면 수정 시각도 그대로 둔다. 단계를 알 수 없는 지원자는 보드에 없으므로 고칠 수 없다.
     */
    edit(changes: ApplicantChanges, at: string): (keyof ApplicantChanges)[] {
        if (this.stage === null) {
            throw new DomainError('단계를 알 수 없는 지원자는 고칠 수 없습니다')
        }
        const values: ApplicantChanges = {}
        for (const field of PROFILE_FIELDS) {
            const value = changes[field]
            if (value !== undefined && normalizeValue(field, value) !== normalizeValue(field, this[field])) {
                values[field] = normalizeValue(field, value)
            }
        }
        const skills = changes.skills && uniqueSkills(changes.skills)
        if (skills && !isSameList(skills, this.skills)) {
            values.skills = skills
        }
        const changed = Object.keys(values) as (keyof ApplicantChanges)[]
        if (changed.length === 0) {
            return changed
        }
        assertProfile(values, at.slice(0, 10))
        if (changed.some((field) => field !== 'memo')) {
            assertContacts({ email: values.email ?? this.email, phone: values.phone ?? this.phone })
        }
        if (values.skills) {
            assertSkills(values.skills)
        }
        Object.assign(this, values)
        if (values.memo !== undefined) {
            this.memo_updated_at = at
        }
        this.updated_at = at
        return changed
    }

    /** 삭제 시각을 기록한다. */
    softDelete(at: string): void {
        this.deleted_at = at
    }

    /** 화면에 보낼 포트폴리오 주소. 빈 칸이면 빈 문자열, 웹 주소가 아니면 null. */
    portfolioWebLink(): string | null {
        return toWebLink(this.portfolio_link)
    }

    /** 화면에 보낼 이력서 주소. 빈 칸이면 빈 문자열, 웹 주소가 아니면 null. */
    resumeWebLink(): string | null {
        return toWebLink(this.resume_link)
    }
}

/** 앞뒤 공백과 빈 값을 버리고, 대소문자, 앞뒤 공백, 한글 자모만 다른 것은 처음 것만 남긴다. */
export function uniqueSkills(values: readonly string[]): string[] {
    const skills = new Map<string, string>()
    for (const skill of values.map((value) => value.trim())) {
        const key = skill.normalize('NFC').toLowerCase()
        if (skill !== '' && !skills.has(key)) {
            skills.set(key, skill)
        }
    }
    return [...skills.values()]
}

/**
 * 옮긴 뒤의 면접 차수. 면접요청과 면접완료에만 차수가 있다.
 * 면접을 본 뒤(면접완료) 다시 면접요청으로 가면 다음 차수다. 마지막 차수를 모르면 1차로 본다.
 */
function nextInterviewRound(from: ApplicantStage | null, to: ApplicantStage, lastRound: number | null): number | null {
    const round = lastRound ?? 1
    if (to === 'INTERVIEW_REQUEST') {
        return from === 'INTERVIEW_DONE' ? round + 1 : round
    }
    return to === 'INTERVIEW_DONE' ? round : null
}

function normalizeProfile(profile: ApplicantProfile): ApplicantProfile {
    return Object.fromEntries(PROFILE_FIELDS.map((field) => [field, normalizeValue(field, profile[field])])) as ApplicantProfile
}

/** 앞뒤 공백을 지운다. 여러 줄을 적는 경력 요약은 줄바꿈도 맞춘다. */
function normalizeValue(field: keyof ApplicantProfile, value: string): string {
    const trimmed = value.trim()
    return field === 'career_summary' ? trimmed.replace(/\r\n?/g, '\n') : trimmed
}

/** 적은 값만 확인한다. today는 한국 날짜 `YYYY-MM-DD`. 이름과 지원일 말고는 비어 있어도 통과한다. */
function assertProfile(values: Partial<ApplicantProfile>, today: string): void {
    assertNotFormula(PROFILE_FIELDS.map((field) => values[field] ?? ''))
    // 비워 둘 수 있는 값은 적지 않았으면 빈 값으로 보면 확인을 통과한다
    const {
        name, applied_on,
        email = '', phone = '', career_summary = '', resume_link = '', portfolio_link = '', desired_salary = '', memo = '',
    } = values
    if (name === '') {
        throw new DomainError('이름은 필수입니다')
    }
    assertLength(name ?? '', 50, '이름')
    if (applied_on !== undefined) {
        // `YYYY-MM-DD`만 받는다. 시각이 붙으면 길이가 달라진다
        if (applied_on.length !== 10 || toKoreanDate(applied_on) !== applied_on) {
            throw new DomainError('지원일은 2026-01-31 형식의 날짜여야 합니다')
        }
        if (applied_on > today) {
            throw new DomainError('지원일은 오늘보다 뒤일 수 없습니다')
        }
    }
    if (email !== '' && !EMAIL_PATTERN.test(email)) {
        throw new DomainError('이메일 형식이 아닙니다')
    }
    assertLength(email, 254, '이메일')
    assertLength(phone, 30, '전화번호')
    assertLength(career_summary, 1000, '경력 요약')
    for (const [link, label] of [[resume_link, '이력서 링크'], [portfolio_link, '포트폴리오 링크']]) {
        if (link !== '' && !NEW_LINK_PATTERN.test(link)) {
            throw new DomainError(`${label}는 https://로 시작해야 합니다`)
        }
        assertLength(link, 2000, label)
    }
    assertSalary(desired_salary)
    if (/[\r\n]/.test(memo)) {
        throw new DomainError('메모는 한 줄로 적어야 합니다')
    }
    assertLength(memo, 200, '메모')
}

/** 시트가 수식으로 볼 수 있는 값을 거부한다. */
function assertNotFormula(values: readonly string[]): void {
    if (values.some((value) => value.trim().startsWith('='))) {
        throw new DomainError("'='로 시작하는 값은 적을 수 없습니다")
    }
}

/** 두 목록의 값과 순서가 같은지 확인한다. */
function isSameList(left: readonly string[], right: readonly string[]): boolean {
    return left.length === right.length && left.every((value, index) => value === right[index])
}

/** 새로 적는 스킬의 규칙. 시트에는 쉼표로 이어 적으므로 이름에 쉼표가 있으면 나뉘어 읽힌다. */
function assertSkills(skills: readonly string[]): void {
    assertNotFormula(skills)
    if (skills.some((skill) => /[,\r\n]/.test(skill))) {
        throw new DomainError('스킬 이름에는 쉼표와 줄바꿈을 넣을 수 없습니다')
    }
    skills.forEach((skill) => assertLength(skill, MAX_SKILL_LENGTH, '스킬'))
    if (skills.length > MAX_SKILLS) {
        throw new DomainError(`스킬은 ${MAX_SKILLS}개까지 적을 수 있습니다`)
    }
}

/** 등록하고 고칠 때의 필수 값. 값 하나씩 확인하는 assertProfile과 나눠, 자동 채우기에는 적용하지 않는다. */
function assertContacts({ email, phone }: Pick<ApplicantProfile, 'email' | 'phone'>): void {
    if (email.trim() === '') {
        throw new DomainError('이메일을 입력해 주세요')
    }
    if (phone.trim() === '') {
        throw new DomainError('전화번호를 입력해 주세요')
    }
}

/** 금액이면 0보다 크고 100,000 이하인 정수, 글이면 한 줄 100자까지. */
function assertSalary(salary: string): void {
    if (NUMERIC_SALARY_PATTERN.test(salary)) {
        const amount = Number(salary)
        if (salary.includes('.') || amount <= 0 || amount > MAX_SALARY) {
            throw new DomainError('희망 연봉은 0보다 크고 100,000 이하인 숫자여야 합니다(만원)')
        }
        return
    }
    if (/[\r\n]/.test(salary)) {
        throw new DomainError('희망 연봉은 한 줄로 적어야 합니다')
    }
    assertLength(salary, 100, '희망 연봉')
}

function assertLength(value: string, max: number, label: string): void {
    if (value.length > max) {
        throw new DomainError(`${label}은(는) ${max.toLocaleString('en-US')}자까지 적을 수 있습니다`)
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
    if (link.trim() === '') {
        return ''
    }
    return WEB_LINK_PATTERN.test(link) ? link : null
}
