import { useEffect, useState } from 'react'
import { bodyLength, bodyLengthText, MAX_BODY_LENGTH, toSrcDoc } from '../../../../../../model/recruit/postingBody.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'

/** 글자마다 깜빡이지 않게 미리보기를 모아서 바꾸는 시간. */
const PREVIEW_DELAY_MS = 300

/** 수정 화면의 입력, 미리보기, 저장. */
export function usePostingEditor() {
  const draft = useRecruitStore((s) => s.editDraft) ?? ''
  const saving = useRecruitStore((s) => s.savingBody)
  const error = useRecruitStore((s) => s.saveError)
  const [preview, setPreview] = useState(draft)

  useEffect(() => {
    const timer = window.setTimeout(() => setPreview(draft), PREVIEW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [draft])

  const length = bodyLength(draft)

  return {
    draft,
    saving,
    error,
    previewDoc: toSrcDoc(preview),
    lengthText: bodyLengthText(length),
    tooLong: length > MAX_BODY_LENGTH,
    change: (value: string) => useRecruitStore.getState().changeDraft(value),
    save: () => void useRecruitStore.getState().saveBody(),
    cancel: () => useRecruitStore.getState().requestCloseBody(),
  }
}
