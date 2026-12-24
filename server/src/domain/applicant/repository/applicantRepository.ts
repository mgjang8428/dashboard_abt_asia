import type { InvalidRow, RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Applicant } from '../entity/applicant.ts'
import { APPLICANT_COLUMNS, type ApplicantMapper } from './mapper/applicantMapper.ts'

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

    /** 다음 번호를 매겨 저장하고, 번호가 붙은 결과를 반환한다. */
    insert(applicant: Applicant): Applicant {
        const record = this.applicantSheet.insert(APPLICANT_COLUMNS.applicant_id, this.applicantMapper.toRecord(applicant))
        return this.applicantMapper.toEntity(record)
    }

    /** 삭제되지 않은 지원자를 시트 순서대로 모두 읽는다. */
    findAll(): Applicant[] {
        return this.readRows().entities.filter((applicant) => applicant.isActive())
    }

    /** 공고의 삭제되지 않은 지원자를 시트 순서대로 읽는다. */
    findByPostingId(postingId: string): Applicant[] {
        return this.findAll().filter((applicant) => applicant.posting_id === postingId)
    }

    /** 번호 칸이 잘못돼 읽을 수 없는 행을 찾는다. 탭이나 헤더가 없으면 에러를 낸다. */
    findInvalidRows(): InvalidRow[] {
        return this.readRows().invalidRows
    }

    /** `삭제시각` 칸만 적는다. */
    softDelete(applicant: Applicant): void {
        this.applicantSheet.update(APPLICANT_COLUMNS.applicant_id, {
            [APPLICANT_COLUMNS.applicant_id]: String(applicant.applicant_id),
            [APPLICANT_COLUMNS.deleted_at]: applicant.deleted_at,
        })
    }

    /** 탭을 읽어 엔티티와 읽을 수 없는 행으로 나눈다. */
    private readRows() {
        return this.rowReader.read(this.applicantSheet.read(), (record) => this.applicantMapper.toEntity(record))
    }
}
