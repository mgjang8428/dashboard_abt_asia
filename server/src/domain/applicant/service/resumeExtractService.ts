import { DomainError } from '../../../common/errors.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import { toResumeExtractResult, type ResumeExtractResult } from '../dto/applicantDto.ts'
import { Applicant } from '../entity/applicant.ts'
import { toDesiredSalary } from '../entity/desiredSalary.ts'
import {
    ResumeExtractError,
    type ExtractedResume,
    type ResumeExtractFailure,
    type ResumeExtractRepository,
} from '../repository/resumeExtractRepository.ts'

const UNAVAILABLE_MESSAGE = '이력서 읽기를 아직 쓸 수 없습니다. 직접 적어 주세요'
const NO_RESULT_MESSAGE = 'Gemini에서 결과를 받지 못했습니다. 잠시 뒤 다시 고르거나 직접 적어 주세요'

/** 키가 없거나 쓸 수 없는 실패. 나머지는 결과를 받지 못한 것으로 안내한다. */
const UNAVAILABLE_FAILURES: ResumeExtractFailure[] = ['키 없음', '인증 실패']

const EMPTY_RESUME: ExtractedResume = { name: null, email: null, career_summary: null, desired_salary: null }

export interface ResumeExtractServiceDeps {
    resumeExtractRepository: ResumeExtractRepository
    logger: Logger
}

/** 이력서 PDF에서 입력 칸에 넣을 값을 읽는다. 아무것도 저장하지 않고 잠금도 걸지 않는다. */
export class ResumeExtractService {
    private readonly resumeExtractRepository: ResumeExtractRepository
    private readonly logger: Logger

    constructor({ resumeExtractRepository, logger }: ResumeExtractServiceDeps) {
        this.resumeExtractRepository = resumeExtractRepository
        this.logger = logger
    }

    /** file은 PDF의 base64다. 규칙에 어긋난 값은 자르지 않고 비운 뒤 이름만 알린다. */
    extract(file: string): ResumeExtractResult {
        const resume = this.read(file)
        const invalidFields: string[] = []
        const accept = (field: keyof ExtractedResume): string | null => {
            const value = resume[field]
            if (value === null) {
                return null
            }
            const accepted = this.accept(field, value)
            if (accepted === null) {
                invalidFields.push(field)
            }
            return accepted
        }
        const values = {
            name: accept('name'),
            email: accept('email'),
            career_summary: accept('career_summary'),
            desired_salary: accept('desired_salary'),
        }
        return toResumeExtractResult(values, invalidFields)
    }

    /** 결과를 받지 못하면 안내를 담은 DomainError를 던진다. 로그에는 종류와 HTTP 상태만 남긴다. */
    private read(file: string): ExtractedResume {
        try {
            const resume = this.resumeExtractRepository.extract(file)
            if (resume === null) {
                this.logger.warn('이력서 읽기: 결과의 형식이 다름 (200)')
                return EMPTY_RESUME
            }
            return resume
        } catch (error) {
            if (!(error instanceof ResumeExtractError)) {
                throw error
            }
            this.logFailure(error)
            throw new DomainError(UNAVAILABLE_FAILURES.includes(error.kind) ? UNAVAILABLE_MESSAGE : NO_RESULT_MESSAGE)
        }
    }

    private logFailure({ kind, status }: ResumeExtractError): void {
        const message = `이력서 읽기 실패: ${kind}${status === null ? '' : ` (${status})`}`
        if (kind === '키 없음') {
            this.logger.warnOnce(message)
        } else {
            this.logger.warn(message)
        }
    }

    /** 칸에 넣을 값. 쓸 수 없으면 null. */
    private accept(field: keyof ExtractedResume, value: string): string | null {
        // 한 줄만 적는 칸은 줄바꿈을 공백으로 바꾼다
        const singleLine = field === 'name' || field === 'desired_salary'
        // 자모가 나뉜 한글은 글자 수가 늘어나므로 먼저 합친다
        const composed = value.normalize('NFC')
        const text = singleLine ? composed.replace(/\r\n?|\n/g, ' ').trim() : composed
        const converted = field === 'desired_salary' ? toDesiredSalary(text) : text
        return converted === null ? null : Applicant.acceptValue(field, converted)
    }
}
