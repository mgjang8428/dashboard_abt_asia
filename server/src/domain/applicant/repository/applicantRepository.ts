import type { RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Applicant } from '../entity/applicant.ts'
import type { ApplicantMapper } from './mapper/applicantMapper.ts'

export interface ApplicantRepositoryDeps {
    applicantSheet: SheetClient
    applicantMapper: ApplicantMapper
    rowReader: RowReader
}

export class ApplicantRepository {
    private readonly applicantSheet: SheetClient
    private readonly applicantMapper: ApplicantMapper
    private readonly rowReader: RowReader

    constructor({ applicantSheet, applicantMapper, rowReader }: ApplicantRepositoryDeps) {
        this.applicantSheet = applicantSheet
        this.applicantMapper = applicantMapper
        this.rowReader = rowReader
    }

    /** 삭제되지 않은 지원자를 시트 순서대로 모두 읽는다. */
    findAll(): Applicant[] {
        return this.rowReader.read(this.applicantSheet.read(), (record) => this.applicantMapper.toEntity(record)).entities
            .filter((applicant) => applicant.isActive())
    }

    /** 공고의 삭제되지 않은 지원자를 시트 순서대로 읽는다. */
    findByPostingId(postingId: string): Applicant[] {
        return this.findAll().filter((applicant) => applicant.posting_id === postingId)
    }
}
