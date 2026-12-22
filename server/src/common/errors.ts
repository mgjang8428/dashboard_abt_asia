/** 도메인 규칙을 어긴 요청. 저장하지 않고 이 에러를 던진다. */
export class DomainError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'DomainError'
    }
}
