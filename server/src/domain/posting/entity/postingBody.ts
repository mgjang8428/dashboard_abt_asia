import { DomainError } from '../../../common/errors.ts'

/** 저장할 수 있는 글자 수(UTF-16 길이). 셀 한도(50,000자)보다 작게 잡는다. */
const MAX_LENGTH = 45_000

/** 공고 본문(HTML). 줄바꿈을 `\n`으로 맞추고 앞뒤 공백을 지운 값을 담는다. */
export class PostingBody {
    readonly value: string

    constructor(html: string) {
        this.value = html.replace(/\r\n?/g, '\n').trim()
    }

    /** 저장할 본문을 만든다. 너무 길거나 시트가 수식으로 볼 수 있으면 에러를 낸다. */
    static create(html: string): PostingBody {
        const body = new PostingBody(html)
        if (body.value.length > MAX_LENGTH) {
            throw new DomainError('본문은 45,000자까지 저장할 수 있습니다')
        }
        if (body.value.startsWith('=')) {
            throw new DomainError('본문은 =로 시작할 수 없습니다')
        }
        return body
    }

    /** 정리한 값이 같은지 확인한다. */
    isSameAs(html: string): boolean {
        return this.value === new PostingBody(html).value
    }
}
