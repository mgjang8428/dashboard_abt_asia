/** 현재 연봉이 함께 적혀 있을 수 있는 글. */
const OTHER_SALARY_PATTERN = /현재|직전|이전|기존/

/** 쉼표가 없거나 세 자리마다 찍힌 숫자. */
const NUMBER = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)`

/** `45,000,000원` */
const WON_PATTERN = new RegExp(`^(${NUMBER})\\s*원$`)

/** `1억원` */
const EOK_PATTERN = /^(\d+)\s*억\s*원$/

/** `4,500만원`, `4천5백만원`, `1억 2,000만원`. 억 뒤의 부분은 숫자이거나 천·백 단위다. */
const MAN_PATTERN = new RegExp(
    `^(?:(\\d+)\\s*억\\s*)?(?:(${NUMBER})|(?:([1-9])\\s*천)?\\s*(?:([1-9])\\s*백)?)\\s*만\\s*원$`,
)

/**
 * 이력서에서 읽은 희망 연봉을 칸에 넣을 값으로 바꾼다. 글 전체가 금액 하나일 때만 만원 단위 숫자로 바꾸고,
 * 나머지는 그대로 둔다. 현재 연봉이 섞였을 수 있는 글은 null이다.
 * 저장할 수 있는 값인지는 확인하지 않는다.
 */
export function toDesiredSalary(text: string): string | null {
    const salary = text.trim()
    if (OTHER_SALARY_PATTERN.test(salary)) {
        return null
    }
    const amount = toManwon(salary)
    return amount === null ? salary : String(amount)
}

/** 만원 단위의 금액. 금액 하나가 아니거나 만원으로 나누어떨어지지 않으면 null. */
function toManwon(text: string): number | null {
    const won = WON_PATTERN.exec(text)
    if (won) {
        return toInteger(toNumber(won[1]) / 10_000)
    }
    const eok = EOK_PATTERN.exec(text)
    if (eok) {
        return toInteger(Number(eok[1]) * 10_000)
    }
    const match = MAN_PATTERN.exec(text)
    if (!match) {
        return null
    }
    const [, hundredMillions, digits, thousands, hundreds] = match
    if (digits === undefined && thousands === undefined && hundreds === undefined) {
        return null
    }
    const man = digits === undefined ? Number(thousands ?? 0) * 1000 + Number(hundreds ?? 0) * 100 : toNumber(digits)
    // `1억 12,000만원`은 잘못 적은 것일 수 있어 바꾸지 않는다
    if (hundredMillions !== undefined && man >= 10_000) {
        return null
    }
    return toInteger(Number(hundredMillions ?? 0) * 10_000 + man)
}

function toNumber(digits: string): number {
    return Number(digits.replaceAll(',', ''))
}

/** 정확히 나타낼 수 있는 정수만 돌려준다. */
function toInteger(value: number): number | null {
    return Number.isSafeInteger(value) ? value : null
}
