import { useEffect, useId, useRef } from 'react'
import { useMediaQuery } from '../../hooks/useMediaQuery.ts'
import FindContent from './components/FindContent.tsx'
import { useFindApplicants } from './hooks/useFindApplicants.ts'

/** 보드 옆에 패널을 둘 만큼 넓은 화면. Tailwind의 xl과 같다. */
const WIDE = '(min-width: 1280px)'

interface FrameProps {
  finder: ReturnType<typeof useFindApplicants>
  onClose: () => void
}

/** 뒤를 막지 않는 오른쪽 패널. */
function FindPanel({ finder, onClose }: FrameProps) {
  const titleId = useId()

  return (
    <aside aria-labelledby={titleId} className="w-80 shrink-0 rounded-xl border border-gray-200 bg-white p-5 shadow-lg">
      <FindContent finder={finder} titleId={titleId} onClose={onClose} />
    </aside>
  )
}

/** 가운데 창. 그리면 바로 열린다. */
function FindDialog({ finder, onClose }: FrameProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal()
    }
  }, [])

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onClose={onClose} className="w-full max-w-lg rounded-xl p-5">
      <FindContent finder={finder} titleId={titleId} onClose={() => dialogRef.current?.close()} />
    </dialog>
  )
}

/** 지난 지원자 찾기. 넓은 화면에서는 오른쪽 패널, 좁은 화면에서는 가운데 창이다. */
function FindApplicants({ postingId, onClose }: { postingId: string; onClose: () => void }) {
  // 화면 너비가 바뀌어도 고른 스킬이 남게 상태를 틀의 바깥에 둔다
  const finder = useFindApplicants(postingId)
  const Frame = useMediaQuery(WIDE) ? FindPanel : FindDialog

  return <Frame finder={finder} onClose={onClose} />
}

export default FindApplicants
