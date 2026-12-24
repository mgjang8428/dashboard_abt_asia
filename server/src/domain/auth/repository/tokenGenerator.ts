/** 토큰에 쓸 임의의 값과 저장할 해시를 만든다. */
export interface TokenGenerator {
    /** 추측할 수 없는 임의의 값. */
    random(): string
    /** 값의 해시. 저장할 때는 원문 대신 이 값을 쓴다. */
    hash(value: string): string
}

/** GAS의 Utilities로 만드는 TokenGenerator. */
export class GasTokenGenerator implements TokenGenerator {
    random(): string {
        return (Utilities.getUuid() + Utilities.getUuid()).replaceAll('-', '')
    }

    /** SHA-256 해시를 16진수로 만든다. GAS의 바이트는 -128~127이라 0~255로 바꾼다. */
    hash(value: string): string {
        const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value)
        return bytes.map((byte) => (byte & 0xff).toString(16).padStart(2, '0')).join('')
    }
}
