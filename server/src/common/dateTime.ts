const KST_OFFSET_MS = 9 * 60 * 60 * 1000

/** Date를 `2026-12-22T10:00:00+09:00`(Asia/Seoul) 형식 문자열로 바꾼다. 한국은 서머타임이 없어 +09:00 고정이다. */
export function formatDateTime(date: Date): string {
    return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 19) + '+09:00'
}
