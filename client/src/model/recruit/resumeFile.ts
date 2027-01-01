/** 읽을 수 있는 파일의 크기. */
const MAX_FILE_BYTES = 20 * 1024 * 1024

const NOT_PDF = 'PDF 파일만 읽을 수 있습니다'
const TOO_LARGE = '20MB 이하의 파일만 읽을 수 있습니다'

/** 한 번에 바꾸는 바이트 수. 3의 배수여야 조각의 base64를 그대로 이어 붙일 수 있다. */
const CHUNK_SIZE = 3 * 8192

/** 파일을 base64로 바꾼다. data URL의 앞부분은 붙지 않는다. 큰 파일에서 스택이 넘치지 않게 나눠서 바꾼다. */
export async function toBase64(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const chunks: string[] = []
  for (let start = 0; start < bytes.length; start += CHUNK_SIZE) {
    // 펼치기(...)는 큰 파일에서 몇 배 느려 apply로 넘긴다
    const chunk = bytes.subarray(start, start + CHUNK_SIZE) as unknown as number[]
    chunks.push(btoa(String.fromCharCode.apply(null, chunk)))
  }
  return chunks.join('')
}

/** 보낼 수 없는 파일이면 안내 문구를, 보낼 수 있으면 null을 돌려준다. 내용은 앞의 표시만 읽는다. */
export async function checkResumeFile(file: File): Promise<string | null> {
  if (!file.name.toLowerCase().endsWith('.pdf')) return NOT_PDF
  if (file.size > MAX_FILE_BYTES) return TOO_LARGE
  return (await file.slice(0, 5).text()) === '%PDF-' ? null : NOT_PDF
}
