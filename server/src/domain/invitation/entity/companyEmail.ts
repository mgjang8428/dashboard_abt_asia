/** 회사 메일의 도메인. */
const COMPANY_EMAIL_DOMAIN = 'abtbeauty.com'

/** 저장하는 형식(소문자)의 메일이 회사 메일인지 확인한다. 하위 도메인이나 이름이 비슷한 도메인은 아니다. */
export function isCompanyEmail(email: string): boolean {
    return email.slice(email.lastIndexOf('@') + 1) === COMPANY_EMAIL_DOMAIN
}
