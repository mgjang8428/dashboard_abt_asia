import { useEffect, useRef, useState, type ClipboardEvent } from 'react'
import { formatHtml } from '../../../../../../model/recruit/formatHtml.ts'
import { readPaste } from '../../../../../../model/recruit/pasteHtml.ts'
import { bodyLength, bodyLengthText, MAX_BODY_LENGTH, toSrcDoc } from '../../../../../../model/recruit/postingBody.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'
import { insertText } from './insertText.ts'

/** 글자마다 깜빡이지 않게 미리보기를 모아서 바꾸는 시간. */
const PREVIEW_DELAY_MS = 300

/** 수정 화면의 입력, 붙여넣기, 줄 맞추기, 미리보기, 저장. */
export function usePostingEditor() {
  const draft = useRecruitStore((s) => s.editDraft) ?? ''
  const saving = useRecruitStore((s) => s.savingBody)
  const error = useRecruitStore((s) => s.saveError)
  const [preview, setPreview] = useState(draft)
  const [droppedImages, setDroppedImages] = useState(0)
  const areaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setPreview(draft), PREVIEW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [draft])

  const length = bodyLength(draft)
  const change = (value: string) => useRecruitStore.getState().changeDraft(value)

  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    if (saving) {
      event.preventDefault()
      return
    }
    const data = event.clipboardData
    const result = readPaste({
      html: data.getData('text/html'),
      text: data.getData('text/plain'),
      imageFiles: Array.from(data.items).filter((item) => item.kind === 'file' && item.type.startsWith('image/')).length,
      fromCodeEditor: Array.from(data.types).includes('vscode-editor-data'),
    })
    setDroppedImages(result.kind === 'insert' ? result.droppedImages : 0)
    if (result.kind === 'default') return
    event.preventDefault()
    if (result.text) insertText(event.currentTarget, result.text, change)
  }

  /** 입력 칸 전체를 선택해 정리한 글로 바꾼다. */
  function format() {
    const area = areaRef.current
    if (!area || saving) return
    const formatted = formatHtml(area.value)
    if (formatted === area.value) return
    area.select()
    insertText(area, formatted, change)
  }

  return {
    draft,
    saving,
    error,
    previewDoc: toSrcDoc(preview),
    lengthText: bodyLengthText(length),
    tooLong: length > MAX_BODY_LENGTH,
    pasteNotice:
      droppedImages > 0
        ? `이미지 ${droppedImages}개는 넣지 못했어요. 인터넷에 있는 이미지만 넣을 수 있어요`
        : '',
    change,
    paste,
    areaRef,
    canFormat: !saving && draft !== '',
    format,
    save: () => {
      setDroppedImages(0)
      void useRecruitStore.getState().saveBody()
    },
    cancel: () => useRecruitStore.getState().requestCloseBody(),
  }
}
