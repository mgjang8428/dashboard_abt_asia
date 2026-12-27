import { useState } from 'react'
import { useStore } from 'zustand'
import { shareableLink } from '../../../../../../model/recruit/copyText.ts'
import { createShareStore } from '../../../../../../store/recruit/shareStore.ts'

/** 공유 버튼 하나의 상태와 동작. */
export function useShare(link: string | null) {
  const [store] = useState(createShareStore)
  const status = useStore(store, (s) => s.status)
  /** 복사할 주소. 없거나 웹 주소가 아니면 null. */
  const address = shareableLink(link)

  return {
    status,
    address,
    share: () => {
      if (address) void store.getState().share(address)
    },
  }
}
