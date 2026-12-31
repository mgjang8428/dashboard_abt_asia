/** execCommand는 줄 수의 제곱으로 느려져, 이보다 길면 몇 초씩 멈춘다. */
const MAX_UNDOABLE_LINES = 300

/** 커서나 선택한 자리에 글을 넣는다. execCommand로 넣어야 Ctrl+Z로 되돌릴 수 있고, 아주 긴 글은 되돌릴 수 없다. */
export function insertText(area: HTMLTextAreaElement, text: string, change: (value: string) => void) {
  area.focus()
  // 성공하면 입력 이벤트가 생겨 onChange로 상태가 바뀐다
  const undoable = text.split('\n').length <= MAX_UNDOABLE_LINES
  if (undoable && document.execCommand('insertText', false, text)) return
  area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end')
  change(area.value)
}
