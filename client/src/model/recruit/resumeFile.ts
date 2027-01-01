/** 한 번에 바꾸는 바이트 수. 3의 배수여야 조각의 base64를 그대로 이어 붙일 수 있다. */
const CHUNK_SIZE = 3 * 8192

/** 파일을 base64로 바꾼다. data URL의 앞부분은 붙지 않는다. 큰 파일에서 스택이 넘치지 않게 나눠서 바꾼다. */
export async function toBase64(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const chunks: string[] = []
  for (let start = 0; start < bytes.length; start += CHUNK_SIZE) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(start, start + CHUNK_SIZE))))
  }
  return chunks.join('')
}
