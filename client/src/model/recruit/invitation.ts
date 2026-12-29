/** 서버가 계정의 메일에 쓰는 형식 검사와 같다. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

export function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim().toLowerCase())
}
