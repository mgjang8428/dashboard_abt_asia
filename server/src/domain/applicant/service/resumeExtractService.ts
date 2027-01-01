import { DomainError } from '../../../common/errors.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import { toResumeExtractResult, type ResumeExtractResult } from '../dto/applicantDto.ts'
import { ResumeExtractError, type ResumeExtractRepository } from '../repository/resumeExtractRepository.ts'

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

    /** file은 PDF의 base64다. */
    extract(file: string): ResumeExtractResult {
        try {
            return toResumeExtractResult(this.resumeExtractRepository.extract(file))
        } catch (error) {
            if (!(error instanceof ResumeExtractError)) {
                throw error
            }
            const message = this.toMessage(error)
            if (error.kind === '키 없음') {
                this.logger.warnOnce(message)
            } else {
                this.logger.warn(message)
            }
            throw new DomainError(message)
        }
    }

    /** 1단계 실험용 임시 안내. 실패 기준을 정하면 사람이 읽는 안내로 바꾼다. */
    private toMessage({ kind, status, diagnosis }: ResumeExtractError): string {
        const detail = [status === null ? null : `HTTP ${status}`, diagnosis].filter(Boolean).join(', ')
        return `이력서 읽기 실패: ${kind}${detail && ` (${detail})`}`
    }
}
