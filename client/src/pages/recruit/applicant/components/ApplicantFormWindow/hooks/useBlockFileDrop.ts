import { useEffect } from 'react'

/** 막지 않으면 브라우저가 놓은 파일을 열어 적던 내용이 사라진다. */
export function blockFileDrop(event: Pick<DragEvent, 'type' | 'dataTransfer' | 'defaultPrevented' | 'preventDefault'>) {
  const { dataTransfer } = event
  // 글자를 끌어다 놓는 것은 그대로 둔다
  if (!dataTransfer?.types.includes('Files')) return
  // 점선 상자가 받기로 한 것은 그대로 두고, 그 밖은 놓을 수 없다고 보인다
  if (event.type === 'dragover' && !event.defaultPrevented) dataTransfer.dropEffect = 'none'
  event.preventDefault()
}

/** 등록 창이 열려 있는 동안 상자 밖에 놓은 파일을 무시한다. */
export function useBlockFileDrop() {
  useEffect(() => {
    window.addEventListener('dragover', blockFileDrop)
    window.addEventListener('drop', blockFileDrop)
    return () => {
      window.removeEventListener('dragover', blockFileDrop)
      window.removeEventListener('drop', blockFileDrop)
    }
  }, [])
}
