import type { Fields } from '../../../common/fields.ts'

/** 링크로 보내도 되는 주소. `javascript:` 같은 주소가 화면에서 실행되지 않게 한다. */
const WEB_LINK_PATTERN = /^https?:\/\//i

/** 목록에서 놓는 자리를 정하는 상태 구분. 진행은 OPEN, 마감은 CLOSED, 그 외 값(빈 값 포함)은 OTHER. */
export type PostingStatusGroup = 'OPEN' | 'OTHER' | 'CLOSED'

const OPEN_STATUS = '진행'
const CLOSED_STATUS = '마감'

/** 채용 공고. 앱에서는 본문과 수정시각만 고친다. */
export class Posting {
    /** 원본(RAW)의 공고ID. 형식을 모르므로 숫자로 바꾸지 않는다. */
    readonly posting_id: string
    title: string
    /** 공고의 직무. 없으면 빈 문자열. */
    job: string
    /** 값의 종류가 정해지지 않아 적힌 그대로 둔다. */
    status: string
    /** 공고 주소. 없으면 빈 문자열. */
    link: string
    readonly created_at: string
    updated_at: string
    deleted_at: string

    constructor(fields: Fields<Posting>) {
        this.posting_id = fields.posting_id
        this.title = fields.title
        this.job = fields.job
        this.status = fields.status
        this.link = fields.link
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 삭제되지 않은 공고인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }

    /** 상태 구분. 한글은 자모가 나뉘어 있을 수 있어(NFD) 완성형으로 맞춰 비교한다. */
    statusGroup(): PostingStatusGroup {
        const status = this.status.normalize('NFC')
        if (status === OPEN_STATUS) {
            return 'OPEN'
        }
        return status === CLOSED_STATUS ? 'CLOSED' : 'OTHER'
    }

    /** 본문이 바뀐 시각을 적는다. */
    markUpdated(at: string): void {
        this.updated_at = at
    }

    /** 화면에 보낼 공고 주소. `https://`나 `http://`로 시작하지 않으면 null. */
    webLink(): string | null {
        return WEB_LINK_PATTERN.test(this.link) ? this.link : null
    }
}
