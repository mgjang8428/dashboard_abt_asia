import { DomainError } from '../../../common/errors.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import { AI_PROVIDER_NAMES, type AiProvider } from '../../setting/entity/aiProvider.ts'
import type { AiProviderService } from '../../setting/service/aiProviderService.ts'
import { toResumeExtractResult, type ExtractResumeCommand, type ResumeExtractResult } from '../dto/applicantDto.ts'
import { Applicant } from '../entity/applicant.ts'
import { toDesiredSalary } from '../entity/desiredSalary.ts'
import {
    ResumeExtractError,
    type ExtractedResume,
    type ResumeExtractFailure,
    type ResumeExtractRepository,
} from '../repository/resumeExtractRepository.ts'

const UNAVAILABLE_MESSAGE = '이력서 읽기를 아직 쓸 수 없습니다. 직접 적어 주세요'
const DISABLED_MESSAGE = 'AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요'
const CHANGED_MESSAGE = '사용하는 AI가 바뀌었습니다. AI 이름을 확인하고 파일을 다시 골라 주세요'
const toNoResultMessage = (aiName: string) => `${aiName}에서 결과를 받지 못했습니다. 잠시 뒤 다시 고르거나 직접 적어 주세요`

/** 키가 없거나 쓸 수 없는 실패. 나머지는 결과를 받지 못한 것으로 안내한다. */
const UNAVAILABLE_FAILURES: ResumeExtractFailure[] = ['키 없음', '인증 실패', '결제 필요']

const EMPTY_RESUME: ExtractedResume = { name: null, email: null, career_summary: null, desired_salary: null }

export interface ResumeExtractServiceDeps {
    geminiResumeExtractRepository: ResumeExtractRepository
    claudeResumeExtractRepository: ResumeExtractRepository
    aiProviderService: AiProviderService
    logger: Logger
}

/** 이력서 PDF에서 입력 칸에 넣을 값을 읽는다. 아무것도 저장하지 않고 잠금도 걸지 않는다. */
export class ResumeExtractService {
    private readonly geminiResumeExtractRepository: ResumeExtractRepository
    private readonly claudeResumeExtractRepository: ResumeExtractRepository
    private readonly aiProviderService: AiProviderService
    private readonly logger: Logger

    constructor({ geminiResumeExtractRepository, claudeResumeExtractRepository, aiProviderService, logger }: ResumeExtractServiceDeps) {
        this.geminiResumeExtractRepository = geminiResumeExtractRepository
        this.claudeResumeExtractRepository = claudeResumeExtractRepository
        this.aiProviderService = aiProviderService
        this.logger = logger
    }

    /** file은 PDF의 base64다. 규칙에 어긋난 값은 자르지 않고 비운 뒤 이름만 알린다. */
    extract({ file, provider: shownProvider }: ExtractResumeCommand): ResumeExtractResult {
        const provider = this.resolveProvider(shownProvider)
        const resume = this.read(provider, file)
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
        return toResumeExtractResult(values, invalidFields, provider)
    }

    /** 지금 설정의 AI. 기능이 꺼졌거나 화면에 보인 AI와 다르면 어느 AI에도 보내지 않고 DomainError를 던진다. */
    private resolveProvider(shownProvider: AiProvider): AiProvider {
        const provider = this.aiProviderService.findActive()
        if (provider === null) {
            throw new DomainError(DISABLED_MESSAGE)
        }
        if (provider !== shownProvider) {
            throw new DomainError(CHANGED_MESSAGE)
        }
        return provider
    }

    /** 설정에서 고른 AI로만 읽고, 실패해도 다른 AI를 부르지 않는다. 결과를 받지 못하면 안내를 담은 DomainError를 던진다. 로그에는 종류와 HTTP 상태만 남긴다. */
    private read(provider: AiProvider, file: string): ExtractedResume {
        const repositories = { gemini: this.geminiResumeExtractRepository, claude: this.claudeResumeExtractRepository }
        const aiName = AI_PROVIDER_NAMES[provider]
        try {
            const resume = repositories[provider].extract(file)
            if (resume === null) {
                this.logger.warn(`이력서 읽기: ${aiName}, 결과의 형식이 다름 (200)`)
                return EMPTY_RESUME
            }
            return resume
        } catch (error) {
            if (!(error instanceof ResumeExtractError)) {
                throw error
            }
            this.logFailure(aiName, error)
            throw new DomainError(UNAVAILABLE_FAILURES.includes(error.kind) ? UNAVAILABLE_MESSAGE : toNoResultMessage(aiName))
        }
    }

    private logFailure(aiName: string, { kind, status }: ResumeExtractError): void {
        const message = `이력서 읽기 실패: ${aiName}, ${kind}${status === null ? '' : ` (${status})`}`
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
