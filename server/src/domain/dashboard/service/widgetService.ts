import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import { toInvalidRowsMessage } from '../../../common/sheet/rowReader.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import {
    toWidgetResult,
    type CreateWidgetCommand,
    type DeleteWidgetCommand,
    type UpdateWidgetCommand,
    type WidgetResult,
} from '../dto/widgetDto.ts'
import { Widget } from '../entity/widget.ts'
import type { WidgetRepository, WidgetRow } from '../repository/widgetRepository.ts'
import type { MetricService } from './metricService.ts'

export interface WidgetServiceDeps {
    widgetRepository: WidgetRepository
    metricService: MetricService
    accountService: AccountService
    lock: Lock
    logger: Logger
    now: () => Date
}

/** 대시보드의 칸을 추가, 조회, 수정, 삭제한다. 추가, 수정, 삭제는 관리자만 한다. */
export class WidgetService {
    private readonly widgetRepository: WidgetRepository
    private readonly metricService: MetricService
    private readonly accountService: AccountService
    private readonly lock: Lock
    private readonly logger: Logger
    private readonly now: () => Date

    constructor({ widgetRepository, metricService, accountService, lock, logger, now }: WidgetServiceDeps) {
        this.widgetRepository = widgetRepository
        this.metricService = metricService
        this.accountService = accountService
        this.lock = lock
        this.logger = logger
        this.now = now
    }

    /** 칸을 맨 뒤에 추가한다. */
    create({ title, metric_id, requester_id }: CreateWidgetCommand): WidgetResult {
        const widget = this.runAsAdmin(requester_id, () => {
            this.assertSelectable(metric_id)
            const created = Widget.create(title, metric_id ?? '', formatDateTime(this.now()))
            // 읽을 수 없는 행이 있으면 새 번호가 겹칠 수 있어 저장하지 않는다
            const invalidRows = this.widgetRepository.findInvalidRows()
            if (invalidRows.length > 0) {
                throw new DomainError(toInvalidRowsMessage(invalidRows))
            }
            return this.widgetRepository.insert(created)
        })
        this.logger.info(`대시보드 칸 추가: 칸 ${widget.widget_id}번`)
        return this.toResult(widget)
    }

    /** 삭제되지 않은 칸을 추가한 순서대로 반환한다. */
    findAll(): WidgetResult[] {
        return this.widgetRepository.findAll().map((widget) => this.toResult(widget))
    }

    /** 칸의 제목과 지표를 고친다. 둘 다 같으면 아무것도 쓰지 않는다. */
    update({ widget_id, updated_at, title, metric_id, requester_id }: UpdateWidgetCommand): WidgetResult {
        const { widget, changed } = this.runAsAdmin(requester_id, () => {
            const row = this.getUnchangedRow(widget_id, updated_at)
            this.assertSelectable(metric_id, row.widget.metric_id)
            const changed = row.widget.update(title, metric_id ?? '', formatDateTime(this.now()))
            if (changed) {
                this.widgetRepository.updateContent(row)
            }
            return { widget: row.widget, changed }
        })
        if (changed) {
            this.logger.info(`대시보드 칸 수정: 칸 ${widget_id}번`)
        }
        return this.toResult(widget)
    }

    /** 칸을 삭제 상태로 바꾼다. 수정시각은 그대로 둔다. */
    delete({ widget_id, updated_at, requester_id }: DeleteWidgetCommand): void {
        this.runAsAdmin(requester_id, () => {
            const row = this.getUnchangedRow(widget_id, updated_at)
            row.widget.softDelete(formatDateTime(this.now()))
            this.widgetRepository.softDeleteRow(row)
        })
        this.logger.info(`대시보드 칸 삭제: 칸 ${widget_id}번`)
    }

    /** 잠금 안에서 요청한 사람이 아직 활성 관리자인지 다시 확인하고 실행한다. 잠금을 기다리는 동안 권한을 잃을 수 있다. */
    private runAsAdmin<T>(requesterId: number, task: () => T): T {
        return this.lock.run(() => {
            const requester = this.accountService.findById(requesterId)
            if (!requester || requester.status !== 'ACTIVE' || !requester.is_admin) {
                this.logger.warn('관리자 API 접근 거부')
                throw new ForbiddenError('관리자만 사용할 수 있습니다')
            }
            return task()
        })
    }

    /** 화면이 받은 뒤로 바뀌지 않은, 삭제되지 않은 칸을 가져온다. 없거나 삭제됐거나 먼저 바뀌었으면 에러를 낸다. */
    private getUnchangedRow(widgetId: number, updatedAt: string): WidgetRow {
        const row = this.widgetRepository.findRowById(widgetId)
        if (!row) {
            throw new DomainError('칸이 없습니다')
        }
        if (row.widget.updated_at !== updatedAt) {
            throw new DomainError('다른 사람이 먼저 바꿨습니다. 새로고침해 주세요')
        }
        return row
    }

    /**
     * 고를 수 있는 지표인지 확인한다. null은 고르지 않은 것이다.
     * 이미 저장된 지표는 목록에서 빠졌어도 그대로 둘 수 있다.
     */
    private assertSelectable(metricId: string | null, storedId = ''): void {
        if (metricId === null || (metricId !== '' && metricId === storedId)) {
            return
        }
        if (!this.metricService.findAll().some((metric) => metric.metric_id === metricId)) {
            throw new DomainError('없는 지표입니다. 다시 골라 주세요')
        }
    }

    /** 칸에 지표의 숫자를 붙인다. */
    private toResult(widget: Widget): WidgetResult {
        return toWidgetResult(widget, this.metricService.findData(widget.metric_id))
    }
}
