import { useEffect, useRef } from 'react'
import { useAuthStore } from '../../../../../../store/auth/authStore.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'
import { useHtmlCopy } from './useHtmlCopy.ts'

/** 공고 창의 열고 닫기와 보기 화면의 동작. */
export function usePostingDialog() {
  const isAdmin = useAuthStore((s) => s.me?.is_admin ?? false)
  const bodyHtml = useRecruitStore((s) => s.bodyHtml)
  const editDraft = useRecruitStore((s) => s.editDraft)
  const saving = useRecruitStore((s) => s.savingBody)
  const asking = useRecruitStore((s) => s.asking)
  const { status, copy } = useHtmlCopy()
  const ref = useRef<HTMLDialogElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    openerRef.current ??= document.activeElement as HTMLElement | null
    if (!ref.current?.open) {
      ref.current?.showModal()
    }
    // 창이 사라지면 열었던 버튼으로 돌아간다
    return () => openerRef.current?.focus()
  }, [])

  const requestClose = () => useRecruitStore.getState().requestCloseBody()

  return {
    ref,
    isAdmin,
    editing: editDraft !== null,
    draft: editDraft ?? '',
    saving,
    asking,
    /** 본문이 비어 있으면 복사와 수정을 보여주지 않는다. */
    empty: bodyHtml !== null && bodyHtml.trim() === '',
    /** 본문을 아직 받지 못했으면 복사와 수정을 막는다. */
    ready: bodyHtml !== null,
    copyStatus: status,
    bodyHtml: bodyHtml ?? '',
    copyHtml: () => {
      if (bodyHtml !== null) copy(bodyHtml)
    },
    startEdit: () => useRecruitStore.getState().startEdit(),
    requestClose,
    /** 브라우저가 막기를 무시하고 닫으면 다시 열고 같은 확인을 거친다. */
    reopen: () => {
      if (!useRecruitStore.getState().bodyOpen || !ref.current?.isConnected) return
      ref.current.showModal()
      requestClose()
    },
    close: () => useRecruitStore.getState().closeBody(),
    keepEditing: () => useRecruitStore.getState().keepEditing(),
    showLatest: () => useRecruitStore.getState().showLatestBody(),
  }
}
