import { useState } from 'react'
import { useStore } from 'zustand'
import { shareableLink } from '../model/copyText.ts'
import { createShareStore } from '../viewmodel/shareStore.ts'

/** 공고 주소를 복사한다. 주소가 없으면 막고 이유를 보여준다. */
function ShareButton({ link }: { link: string | null }) {
  const [store] = useState(createShareStore)
  const status = useStore(store, (s) => s.status)
  const share = useStore(store, (s) => s.share)
  const address = shareableLink(link)

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={address ? () => void share(address) : undefined}
        disabled={!address}
        className="border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
      >
        공유
      </button>
      {!address && <span className="text-xs text-gray-500">공고 링크가 없습니다</span>}
      <span role="status" className="text-xs text-gray-500">
        {status === 'copied' && '복사했습니다'}
        {status === 'manual' && 'Ctrl+C로 복사해 주세요'}
      </span>
      {status === 'manual' && address && (
        <input
          readOnly
          autoFocus
          value={address}
          onFocus={(event) => event.target.select()}
          aria-label="공고 링크"
          className="w-full min-w-0"
        />
      )}
    </div>
  )
}

export default ShareButton
