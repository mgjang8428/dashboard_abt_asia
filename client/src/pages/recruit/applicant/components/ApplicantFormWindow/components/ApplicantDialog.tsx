import { useEffect, useRef, type ReactNode } from 'react'
import ConfirmDialog from '../../../../../../components/ConfirmDialog.tsx'
import type { ApplicantFormModel } from '../../../hooks/useApplicantForm.ts'

interface Props {
  title: string
  discardTitle: string
  model: ApplicantFormModel
  onClose: () => void
  className: string
  children: ReactNode
}

/** 지원자 입력 창의 틀. 그리면 바로 열리고, 닫기와 확인 창을 맡는다. */
function ApplicantDialog({ title, discardTitle, model, onClose, className, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const { form, confirming, done, isDone, requestClose, confirmDuplicate, confirmDiscard, cancelConfirm } = model

  useEffect(() => {
    if (!ref.current?.open) {
      ref.current?.showModal()
    }
  }, [])

  useEffect(() => {
    if (done) ref.current?.close()
  }, [done])

  return (
    <>
      <dialog
        ref={ref}
        aria-label={title}
        onCancel={(event) => {
          // 파일 선택 창을 그냥 닫아도 파일 입력의 cancel이 여기까지 올라온다
          if (event.target !== event.currentTarget) return
          event.preventDefault()
          requestClose()
        }}
        // Esc를 거듭 누르면 브라우저가 막기를 무시하고 닫으므로 다시 연다
        onClose={() => {
          if (isDone()) return onClose()
          ref.current?.showModal()
          requestClose()
        }}
        className={className}
      >
        {children}
      </dialog>

      {/* 입력 창 안에 넣으면 확인 창의 close가 입력 창에도 전해지므로 밖에 둔다 */}
      {confirming === 'duplicate' && (
        <ConfirmDialog
          title="같은 이름의 지원자"
          message={`이 공고에 ${form.name.trim()} 지원자가 이미 있습니다. 그래도 등록할까요?`}
          confirmLabel="등록하기"
          onConfirm={confirmDuplicate}
          onCancel={cancelConfirm}
        />
      )}
      {confirming === 'discard' && (
        <ConfirmDialog
          title={discardTitle}
          message="저장하지 않은 내용이 사라집니다"
          confirmLabel="닫기"
          onConfirm={confirmDiscard}
          onCancel={cancelConfirm}
        />
      )}
    </>
  )
}

export default ApplicantDialog
