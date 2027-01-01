/** 공유할 수 있는 주소. 없거나 웹 주소가 아니면 null. */
export function shareableLink(link: string | null): string | null {
  return link && /^https?:\/\//i.test(link) ? link : null
}

/**
 * 클립보드에 복사한다. 웹앱이 Google의 iframe 안에서 돌아가 브라우저가 막을 수 있어 두 가지 방법을 차례로 쓴다.
 * 모두 막히면 false이고, 화면에서 직접 복사하게 안내한다.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return copyBySelection(text)
  }
}

/** 보이지 않는 입력 칸에 글을 넣고 선택해 복사한다. */
function copyBySelection(text: string): boolean {
  const focused = document.activeElement as HTMLElement | null
  const area = document.createElement('textarea')
  area.value = text
  area.style.position = 'fixed'
  area.style.opacity = '0'
  // 창이 열린 동안에는 창 밖을 선택할 수 없어 맨 위에 열린 창 안에 만든다
  const dialogs = document.querySelectorAll('dialog[open]')
  const host = dialogs[dialogs.length - 1] ?? document.body
  host.appendChild(area)
  try {
    area.select()
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
    focused?.focus()
  }
}
