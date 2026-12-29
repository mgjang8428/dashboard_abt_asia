/** 이름 자리에 보여줄 값. 이메일로 등록해 성명이 빈 사람은 이메일이다. */
export function displayName(name: string | null | undefined, email: string): string {
  return name || email
}

/** `이름(이메일)`. 성명이 비면 이메일을 한 번만 쓴다. */
export function nameWithEmail(name: string, email: string): string {
  return name ? `${name}(${email})` : email
}
