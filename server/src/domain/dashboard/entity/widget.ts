import { DomainError } from '../../../common/errors.ts'
import type { Fields } from '../../../common/fields.ts'

const MAX_TITLE_LENGTH = 50

/** 대시보드의 칸 하나. */
export class Widget {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly widget_id: number | null
    title: string
    /** 고른 지표의 코드. 고르지 않았으면 빈 문자열. */
    metric_id: string
    readonly created_at: string
    updated_at: string
    deleted_at: string

    constructor(fields: Fields<Widget>) {
        this.widget_id = fields.widget_id
        this.title = fields.title
        this.metric_id = fields.metric_id
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 새 칸을 만든다. 제목의 앞뒤 공백을 지우고, 규칙에 어긋나면 에러를 낸다. */
    static create(title: string, metricId: string, at: string): Widget {
        const trimmed = title.trim()
        assertTitle(trimmed)
        return new Widget({
            widget_id: null, title: trimmed, metric_id: metricId, created_at: at, updated_at: at, deleted_at: '',
        })
    }

    /** 삭제되지 않은 칸인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }

    /** 제목, 지표, 수정 시각을 바꾼다. 앞뒤 공백을 지운 제목과 지표가 모두 지금과 같으면 그대로 두고 false를 반환한다. */
    update(title: string, metricId: string, at: string): boolean {
        const trimmed = title.trim()
        if (trimmed === this.title.trim() && metricId === this.metric_id) {
            return false
        }
        assertTitle(trimmed)
        this.title = trimmed
        this.metric_id = metricId
        this.updated_at = at
        return true
    }

    /** 삭제 시각을 기록한다. */
    softDelete(at: string): void {
        this.deleted_at = at
    }
}

/** 에러 메시지에는 적은 값을 넣지 않는다. */
function assertTitle(title: string): void {
    // 시트가 수식으로 볼 수 있는 값
    if (title.startsWith('=')) {
        throw new DomainError("'='로 시작하는 값은 적을 수 없습니다")
    }
    if (title === '') {
        throw new DomainError('제목은 필수입니다')
    }
    if (/[\r\n]/.test(title)) {
        throw new DomainError('제목은 한 줄로 적어야 합니다')
    }
    if (title.length > MAX_TITLE_LENGTH) {
        throw new DomainError(`제목은 ${MAX_TITLE_LENGTH}자까지 적을 수 있습니다`)
    }
}
