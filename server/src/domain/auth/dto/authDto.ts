export interface TokenResult {
    /** 모든 secure API에 쓰는 토큰. 30분 동안 쓸 수 있다. */
    accessToken: string
    /** 두 토큰을 새로 받을 때만 쓰는 토큰. 갱신할 때마다 바뀐다. */
    refreshToken: string
}
