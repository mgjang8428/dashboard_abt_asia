interface EnterEvent {
  key: string
  nativeEvent: { isComposing: boolean }
  preventDefault: () => void
}

/** 스킬 칸의 Enter는 등록하지 않고 알약을 만든다. 한글을 조합하는 중이면 알약도 만들지 않는다. */
export function handleSkillEnter(event: EnterEvent, commit: () => void) {
  if (event.key !== 'Enter') return
  event.preventDefault()
  if (!event.nativeEvent.isComposing) commit()
}
