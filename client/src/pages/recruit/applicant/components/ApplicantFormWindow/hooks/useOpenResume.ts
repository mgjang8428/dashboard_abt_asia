import { useEffect, useRef } from 'react'

/** 고른 PDF를 새 탭에 연다. 만든 임시 주소는 파일이 바뀌거나 사라지면 없앤다. 이미 열린 탭은 그대로 보인다. */
export function useOpenResume(file: File) {
  const url = useRef<string | null>(null)

  useEffect(
    () => () => {
      if (url.current) URL.revokeObjectURL(url.current)
      url.current = null
    },
    [file],
  )

  return () => {
    // 이름만 PDF인 파일이 웹 페이지로 실행되지 않게 형식을 정한다
    url.current ??= URL.createObjectURL(file.slice(0, file.size, 'application/pdf'))
    // 1단계 실험에서 GAS 웹앱에서 열리는 것을 확인한 호출이다
    window.open(url.current)
  }
}
