import type { Logger } from '../../../common/logger/logger.ts'
import type { InvalidRow, RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { SheetRecord } from '../../../common/sheet/sheetFormat.ts'
import type { Applicant, ApplicantChanges } from '../entity/applicant.ts'
import { APPLICANT_COLUMNS, type ApplicantMapper } from './mapper/applicantMapper.ts'

/** 지원자와 그 지원자가 적힌 시트의 행 번호. */
export interface ApplicantRow {
    rowNumber: number
    applicant: Applicant
}

export interface ApplicantRepositoryDeps {
    applicantSheet: SheetClient
    applicantMapper: ApplicantMapper
    rowReader: RowReader
    logger: Logger
}

export class ApplicantRepository {
    private readonly applicantSheet: SheetClient
    private readonly applicantMapper: ApplicantMapper
    private readonly rowReader: RowReader
    private readonly logger: Logger

    constructor({ applicantSheet, applicantMapper, rowReader, logger }: ApplicantRepositoryDeps) {
        this.applicantSheet = applicantSheet
        this.applicantMapper = applicantMapper
        this.rowReader = rowReader
        this.logger = logger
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

    /**
     * 번호로 삭제되지 않은 지원자와 행 번호를 찾는다. 없으면 null.
     * 같은 번호의 삭제된 행이 위에 있어도 유효한 행을 찾는다.
     */
    findRowById(applicantId: number): ApplicantRow | null {
        const row = this.applicantSheet.read().rows.find(({ record }) =>
            Number(record[APPLICANT_COLUMNS.applicant_id]) === applicantId && record[APPLICANT_COLUMNS.deleted_at] === '')
        return row ? { rowNumber: row.rowNumber, applicant: this.applicantMapper.toEntity(row.record) } : null
    }

    /** 번호 칸이 잘못돼 읽을 수 없는 행을 찾는다. 탭이나 헤더가 없으면 에러를 낸다. */
    findInvalidRows(): InvalidRow[] {
        return this.readRows().invalidRows
    }

    /**
     * 단계를 옮길 때 바뀌는 칸만 적는다. 번호로 찾으면 같은 번호의 삭제된 행에 쓸 수 있어 행 번호로 쓴다.
     * 행 번호는 바뀔 수 있으므로 찾기부터 한 잠금 안에서 부른다.
     */
    updateStage(row: ApplicantRow): void {
        this.updateColumns(row, ['stage', 'stage_changed_at', 'interview_round', 'updated_at'])
    }

    /** 고친 값과 수정시각의 칸만 적는다. 메모를 고쳤으면 메모_수정시각도 적는다. updateStage처럼 행 번호로 쓴다. */
    updateProfile(row: ApplicantRow, changed: readonly (keyof ApplicantChanges)[]): void {
        const memoFields = changed.includes('memo') ? ['memo_updated_at' as const] : []
        this.updateColumns(row, [...changed, ...memoFields, 'updated_at'])
    }

    /** `삭제시각` 칸만 읽은 행 번호에 적는다. updateStage처럼 찾기부터 한 잠금 안에서 부른다. */
    softDeleteRow(row: ApplicantRow): void {
        this.updateColumns(row, ['deleted_at'])
    }

    /** `삭제시각` 칸만 적는다. 방금 등록해 번호가 겹치지 않는 지원자를 되돌릴 때 쓴다. */
    softDelete(applicant: Applicant): void {
        this.applicantSheet.update(APPLICANT_COLUMNS.applicant_id, {
            [APPLICANT_COLUMNS.applicant_id]: String(applicant.applicant_id),
            [APPLICANT_COLUMNS.deleted_at]: applicant.deleted_at,
        })
    }

    private updateColumns({ rowNumber, applicant }: ApplicantRow, fields: readonly (keyof typeof APPLICANT_COLUMNS)[]): void {
        const record = this.applicantMapper.toRecord(applicant)
        const columns = fields.map((field) => APPLICANT_COLUMNS[field])
        this.applicantSheet.updateRow(rowNumber, Object.fromEntries(columns.map((column) => [column, record[column]])))
    }

    /** 탭을 읽어 엔티티와 읽을 수 없는 행으로 나눈다. */
    private readRows() {
        return this.rowReader.read(this.applicantSheet.read(), (record) => {
            const applicant = this.applicantMapper.toEntity(record)
            this.reportInvalidSource(record, applicant)
            return applicant
        })
    }

    /** 적혀 있지만 읽을 수 없는 원래_지원자_id는 지원자 번호만 로그에 남긴다. */
    private reportInvalidSource(record: SheetRecord, applicant: Applicant): void {
        if (applicant.isActive() && record[APPLICANT_COLUMNS.source_applicant_id] !== '' && applicant.source_applicant_id === null) {
            this.logger.warnOnce(`지원자 ${applicant.applicant_id}번: 원래_지원자_id 값을 알 수 없습니다`)
        }
    }
}
