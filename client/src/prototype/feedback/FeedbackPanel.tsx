import { useEffect, useRef, useState } from 'react'
import { useRouteStore } from '../../stores/routeStore.ts'
import { useMenuStore } from '../../stores/menuStore.ts'
import { CloseIcon } from '../components/icons.tsx'
import ElementHighlight from './ElementHighlight.tsx'
import { findElement, getElementLabel, getFeedbackTarget, getSelector } from './elementInfo.ts'
import { createFeedback, deleteFeedback, isGas, listFeedback, type Feedback } from './feedbackApi.ts'

const BRAND = '#9E1F24'
const PICK_COLOR = '#2563eb'

/**
 * 요소별 피드백 패널. 어떤 화면에서든 오른쪽 가장자리에 손잡이가 붙어 있고, 누르면 패널이 펼쳐져 본문을 덮는다.
 * '요소 선택'을 누른 뒤 화면의 요소를 누르면 그 요소에 피드백을 남길 수 있다.
 * GAS 웹앱에서는 구글 시트에 저장하고, 로컬 개발 서버에서는 메모리에만 저장한다.
 */
function FeedbackPanel() {
  const page = useRouteStore((state) => state.page)
  const selectedMenu = useMenuStore((state) => state.selected)

  const panelRef = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const [picking, setPicking] = useState(false)
  const [hovered, setHovered] = useState<Element | null>(null)
  const [target, setTarget] = useState<Element | null>(null)
  const [content, setContent] = useState('')
  const [feedbackList, setFeedbackList] = useState<Feedback[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** 목록에서 눌러 잠깐 강조하는 요소. */
  const [flashed, setFlashed] = useState<Element | null>(null)

  /** 지금 보고 있는 화면 이름. 예: 로그인, 채용 > 공고 목록 */
  const screen =
    page === 'login'
      ? '로그인'
      : selectedMenu
        ? [selectedMenu.menu, selectedMenu.sub].filter(Boolean).join(' > ')
        : '메인 (메뉴 선택 전)'
  const screenFeedback = feedbackList.filter((feedback) => feedback.screen === screen)

  /** 시트에서 피드백 목록을 다시 불러온다. */
  const reload = () => {
    setLoading(true)
    setError(null)
    listFeedback()
      .then(setFeedbackList)
      .catch((e: unknown) => setError(`불러오지 못했습니다. ${String(e)}`))
      .finally(() => setLoading(false))
  }

  const openPanel = () => {
    setOpen(true)
    reload()
  }

  // 요소 선택 중: 마우스를 올린 요소를 표시하고, 누르면 대상으로 정한다. 패널 안은 제외. ESC로 취소.
  useEffect(() => {
    if (!picking) return
    const isOutsidePanel = (el: EventTarget | null): el is Element =>
      el instanceof Element && !panelRef.current?.contains(el)

    // 마우스를 올린 요소에서 가장 가까운, id가 붙은 요소를 표시한다. 누르면 그 요소가 대상이 된다.
    const onMove = (e: MouseEvent) => setHovered(isOutsidePanel(e.target) ? getFeedbackTarget(e.target) : null)
    const onClick = (e: MouseEvent) => {
      if (!isOutsidePanel(e.target)) return
      // 선택하는 동안에는 화면의 버튼이 실제로 동작하지 않게 막는다.
      e.preventDefault()
      e.stopPropagation()
      setTarget(getFeedbackTarget(e.target))
      setPicking(false)
      setHovered(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setPicking(false)
      setHovered(null)
    }
    document.addEventListener('mousemove', onMove, true)
    document.addEventListener('click', onClick, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousemove', onMove, true)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [picking])

  // 목록에서 누른 요소는 2초 동안만 강조한다.
  useEffect(() => {
    if (!flashed) return
    const timer = setTimeout(() => setFlashed(null), 2000)
    return () => clearTimeout(timer)
  }, [flashed])

  const save = async () => {
    if (!target || !content.trim()) return
    setSaving(true)
    setError(null)
    try {
      const saved = await createFeedback({
        screen,
        element: getElementLabel(target),
        selector: getSelector(target),
        content: content.trim(),
      })
      setFeedbackList((list) => [...list, saved])
      setTarget(null)
      setContent('')
    } catch (e) {
      setError(`저장하지 못했습니다. ${String(e)}`)
    } finally {
      setSaving(false)
    }
  }

  /** 피드백을 지운다. 브라우저 기본 확인 창으로 한 번 묻는다. */
  const remove = async (feedback: Feedback) => {
    if (!window.confirm('이 피드백을 삭제하시겠습니까?')) return
    setError(null)
    try {
      await deleteFeedback(feedback.id)
      setFeedbackList((list) => list.filter((item) => item.id !== feedback.id))
    } catch (e) {
      setError(`삭제하지 못했습니다. ${String(e)}`)
    }
  }

  /** 피드백을 남긴 요소를 찾아 화면에 보이게 하고 강조한다. 화면이 바뀌어 못 찾으면 알린다. */
  const showElement = (feedback: Feedback) => {
    const element = findElement(feedback.selector)
    if (!element || panelRef.current?.contains(element)) {
      setError('이 요소를 지금 화면에서 찾지 못했습니다.')
      return
    }
    setError(null)
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlashed(element)
  }

  // 선택 중인 요소, 고른 요소, 목록에서 누른 요소를 화면 위에 표시한다(패널이 닫혀 있으면 보이지 않는다).
  const highlights = open && (
    <>
      {picking && hovered && (
        <ElementHighlight element={hovered} color={PICK_COLOR} label={`${getElementLabel(hovered)} ${getSelector(hovered)}`} />
      )}
      {target && <ElementHighlight element={target} color={BRAND} label="피드백 대상" />}
      {flashed && <ElementHighlight element={flashed} color={BRAND} />}
    </>
  )

  if (!open) {
    return (
      <button
        type="button"
        onClick={openPanel}
        className="fixed top-1/2 right-0 z-[60] -translate-y-1/2 rounded-l-md rounded-r-none bg-[#9E1F24] px-2 py-4 text-sm font-semibold text-white shadow-lg [writing-mode:vertical-rl] hover:bg-[#861a1f]"
      >
        피드백
      </button>
    )
  }

  return (
    <>
      {highlights}
      <aside
        ref={panelRef}
        className="fixed top-0 right-0 bottom-0 z-[60] flex w-80 flex-col border-l border-gray-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-gray-200 py-2 pr-2 pl-4">
          <h5>피드백</h5>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              setPicking(false)
              setTarget(null)
            }}
            aria-label="피드백 닫기"
            className="rounded-full bg-transparent p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex flex-col gap-3 border-b border-gray-200 p-4">
          <p className="text-xs text-gray-500">
            화면 <span className="font-medium text-gray-900">{screen}</span>
          </p>

          {target ? (
            <div className="flex items-center justify-between gap-2 rounded-xs bg-gray-50 px-2 py-1.5 text-sm">
              <span className="flex min-w-0 flex-col">
                <span className="truncate" title={getElementLabel(target)}>
                  {getElementLabel(target)}
                </span>
                <span className="truncate font-mono text-xs text-gray-500" title={getSelector(target)}>
                  {getSelector(target)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="shrink-0 border border-gray-300 bg-white px-2 py-0.5 text-xs text-gray-700 hover:bg-gray-50"
              >
                다시 선택
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setPicking(!picking)}
              className={picking ? 'bg-blue-600 text-white' : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}
            >
              {picking ? '피드백할 요소를 누르세요 (ESC 취소)' : '요소 선택'}
            </button>
          )}

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={target ? '의견을 적어 주세요' : '먼저 요소를 선택하세요'}
            disabled={!target}
            rows={4}
            className="resize-none text-sm"
          />
          <button type="button" onClick={save} disabled={!target || !content.trim() || saving}>
            {saving ? '저장 중…' : '저장'}
          </button>
          {error && <p className="text-xs text-red-600">{error}</p>}
          {!isGas() && <small>로컬 개발 환경이라 시트 대신 임시로 저장합니다. 새로고침하면 사라집니다.</small>}
        </div>

        <div className="flex items-center justify-between px-4 pt-3 pb-1">
          <span className="text-sm font-medium text-gray-900">이 화면의 피드백 {screenFeedback.length}건</span>
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="bg-transparent px-1 py-0 text-xs text-gray-500 hover:text-gray-900"
          >
            {loading ? '불러오는 중…' : '새로고침'}
          </button>
        </div>
        <ul className="flex-1 overflow-y-auto px-4 pb-4">
          {screenFeedback.length === 0 && !loading && (
            <li className="py-6 text-center text-sm text-gray-400">아직 피드백이 없습니다.</li>
          )}
          {screenFeedback.map((feedback) => (
            <li key={feedback.id} className="flex items-start gap-1 border-b border-gray-100 last:border-b-0">
              <button
                type="button"
                onClick={() => showElement(feedback)}
                className="flex min-w-0 flex-1 flex-col gap-1 bg-transparent px-0 py-2.5 text-left font-normal hover:bg-gray-50"
              >
                <span className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[#9E1F24]" title={feedback.selector}>
                    {feedback.element}
                  </span>
                  <span className="shrink-0 rounded-xs bg-gray-100 px-1.5 py-0.5 text-gray-600">{feedback.status}</span>
                </span>
                <span className="text-sm whitespace-pre-wrap text-gray-900">{feedback.content}</span>
                <span className="text-xs text-gray-400">{feedback.createdAt}</span>
              </button>
              <button
                type="button"
                onClick={() => remove(feedback)}
                aria-label="피드백 삭제"
                title="삭제"
                className="mt-2 shrink-0 rounded-full bg-transparent p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-600"
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </>
  )
}

export default FeedbackPanel
