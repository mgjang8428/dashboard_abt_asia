import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { createShareStore } from '../../../../../../store/recruit/shareStore.ts'

/** 알림을 보여주는 시간. */
const NOTICE_MS = 3000

/** HTML 원문 복사와 알림. 복사 버튼마다 하나씩 쓴다. */
export function useHtmlCopy() {
  // 글을 복사하고 결과를 남기는 동작은 공유 버튼과 같다
  const [store] = useState(createShareStore)
  const status = useStore(store, (s) => s.status)

  useEffect(() => {
    if (status !== 'copied') return
    const timer = window.setTimeout(() => store.setState({ status: 'idle' }), NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [status, store])

  return {
    status,
    copy: (html: string) => void store.getState().share(html),
  }
}
