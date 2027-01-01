import type { Fields } from '../../../../common/fields.ts'
import { toNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { Applicant, type ApplicantStage } from '../../entity/applicant.ts'

/** 엔티티의 값 이름 → `지원자` 탭의 열 이름. */
export const APPLICANT_COLUMNS = {
    applicant_id: '지원자_id',
    name: '이름',
    posting_id: '공고_id',
    applied_on: '지원일',
    stage: '현재_단계',
    stage_changed_at: '단계_변경시각',
    interview_round: '면접_차수',
    email: '이메일',
    career_summary: '경력_요약',
    portfolio_link: '포트폴리오_링크',
    resume_link: '이력서_링크',
    desired_salary: '희망_연봉',
    memo: '메모',
    memo_updated_at: '메모_수정시각',
    created_at: '등록시각',
    updated_at: '수정시각',
    deleted_at: '삭제시각',
    skills: '태그',
    source_applicant_id: '원래_지원자_id',
    phone: '전화번호',
} as const satisfies Record<keyof Fields<Applicant>, string>

export const APPLICANT_HEADERS = Object.values(APPLICANT_COLUMNS)

/** 단계 → `현재_단계`에 적는 값. */
export const STAGE_TEXTS: Record<ApplicantStage, string> = {
    REJECTED: '불합격',
    DOCUMENT: '서류접수',
    INTERVIEW_REQUEST: '면접요청',
    INTERVIEW_DONE: '면접완료',
    ONBOARDING: '입사프로세스',
}

/** 단계를 5개로 줄이기 전의 값. 시트를 바꾸기 전까지 읽기만 한다. 보류는 어느 단계로도 읽지 않는다. */
const LEGACY_STAGE_TEXTS: Record<string, ApplicantStage> = {
    평가: 'INTERVIEW_DONE',
    오퍼레터: 'ONBOARDING',
    입사확정: 'ONBOARDING',
}

export class ApplicantMapper {
    /** 시트 행을 지원자로 바꾼다. */
    toEntity(record: SheetRecord): Applicant {
        return new Applicant({
            applicant_id: toNum(record[APPLICANT_COLUMNS.applicant_id], APPLICANT_COLUMNS.applicant_id),
            name: record[APPLICANT_COLUMNS.name],
            posting_id: record[APPLICANT_COLUMNS.posting_id],
            applied_on: record[APPLICANT_COLUMNS.applied_on],
            stage: toStage(record[APPLICANT_COLUMNS.stage]),
            stage_changed_at: record[APPLICANT_COLUMNS.stage_changed_at],
            interview_round: toRound(record[APPLICANT_COLUMNS.interview_round]),
            email: record[APPLICANT_COLUMNS.email],
            phone: record[APPLICANT_COLUMNS.phone],
            skills: toSkills(record[APPLICANT_COLUMNS.skills]),
            source_applicant_id: toSourceId(record[APPLICANT_COLUMNS.source_applicant_id]),
            career_summary: record[APPLICANT_COLUMNS.career_summary],
            portfolio_link: record[APPLICANT_COLUMNS.portfolio_link],
            resume_link: record[APPLICANT_COLUMNS.resume_link],
            desired_salary: record[APPLICANT_COLUMNS.desired_salary],
            memo: record[APPLICANT_COLUMNS.memo],
            memo_updated_at: record[APPLICANT_COLUMNS.memo_updated_at],
            created_at: record[APPLICANT_COLUMNS.created_at],
            updated_at: record[APPLICANT_COLUMNS.updated_at],
            deleted_at: record[APPLICANT_COLUMNS.deleted_at],
        })
    }

    /** 지원자를 시트 행으로 바꾼다. 알 수 없는 단계는 비워 둔다. */
    toRecord(applicant: Applicant): SheetRecord {
        return {
            [APPLICANT_COLUMNS.applicant_id]: applicant.applicant_id === null ? '' : String(applicant.applicant_id),
            [APPLICANT_COLUMNS.name]: applicant.name,
            [APPLICANT_COLUMNS.posting_id]: applicant.posting_id,
            [APPLICANT_COLUMNS.applied_on]: applicant.applied_on,
            [APPLICANT_COLUMNS.stage]: applicant.stage === null ? '' : STAGE_TEXTS[applicant.stage],
            [APPLICANT_COLUMNS.stage_changed_at]: applicant.stage_changed_at,
            [APPLICANT_COLUMNS.interview_round]: applicant.interview_round === null ? '' : String(applicant.interview_round),
            [APPLICANT_COLUMNS.email]: applicant.email,
            [APPLICANT_COLUMNS.career_summary]: applicant.career_summary,
            [APPLICANT_COLUMNS.portfolio_link]: applicant.portfolio_link,
            [APPLICANT_COLUMNS.resume_link]: applicant.resume_link,
            [APPLICANT_COLUMNS.desired_salary]: applicant.desired_salary,
            [APPLICANT_COLUMNS.memo]: applicant.memo,
            [APPLICANT_COLUMNS.memo_updated_at]: applicant.memo_updated_at,
            [APPLICANT_COLUMNS.created_at]: applicant.created_at,
            [APPLICANT_COLUMNS.updated_at]: applicant.updated_at,
            [APPLICANT_COLUMNS.deleted_at]: applicant.deleted_at,
            [APPLICANT_COLUMNS.skills]: applicant.skills.join(', '),
            [APPLICANT_COLUMNS.source_applicant_id]: applicant.source_applicant_id === null ? '' : String(applicant.source_applicant_id),
            [APPLICANT_COLUMNS.phone]: applicant.phone,
        }
    }
}

/** 단계 칸의 값을 바꾼다. 한글은 자모가 나뉘어 있을 수 있어(NFD) 완성형으로 맞추고, 공백은 무시한다. 모르는 값이면 null. */
export function toStage(text: string): ApplicantStage | null {
    const normalized = text.normalize('NFC').replace(/\s/g, '')
    const stages = Object.keys(STAGE_TEXTS) as ApplicantStage[]
    return stages.find((stage) => STAGE_TEXTS[stage] === normalized) ?? LEGACY_STAGE_TEXTS[normalized] ?? null
}

/** 쉼표로 나눈 스킬. 빈 값은 버리고, 대소문자, 앞뒤 공백, 한글 자모만 다른 것은 처음 것만 남긴다. */
function toSkills(text: string): string[] {
    const skills = new Map<string, string>()
    for (const skill of text.split(',').map((part) => part.trim())) {
        const key = skill.normalize('NFC').toLowerCase()
        if (skill !== '' && !skills.has(key)) {
            skills.set(key, skill)
        }
    }
    return [...skills.values()]
}

/** 원래 지원자 번호. 비었거나 1 이상의 정수가 아니면 null. */
function toSourceId(text: string): number | null {
    const id = Number(text)
    return Number.isInteger(id) && id >= 1 ? id : null
}

/** 차수 칸의 값을 바꾼다. 비었거나 1 이상의 정수가 아니면 null. 저장할 때 빈 칸이 1로 바뀌지 않게 한다. */
export function toRound(text: string): number | null {
    const round = Number(text)
    return Number.isInteger(round) && round >= 1 ? round : null
}
