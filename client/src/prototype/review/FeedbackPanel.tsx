import { useEffect, useRef, useState } from 'react'
import { getElementLabel, getSelector } from './elementInfo.ts'
import {
  createFeedback,
  deleteFeedback,
  teamMembers,
  updateFeedbackStatus,
  writers,
  type Feedback,
  type FeedbackStatus,
  type TeamMember,
  type Writer,
} from './feedbackApi.ts'
import { isGas } from './env.ts'
import { useFeedbackStore } from './feedbackStore.ts'
import { usePanelStore } from './panelStore.ts'
import { useScreenName } from './useScreenName.ts'
import { useElementPicker } from './useElementPicker.tsx'
import Markdown from './Markdown.tsx'
import { DeleteButton, ListHeader, PillSelect, SidePanel, TargetField } from './components.tsx'

/**
 * 요소별 피드백 패널. 오른쪽 '피드백' 손잡이를 누르면 열려 본문을 덮는다.
 * '요소 선택'을 누른 뒤 화면의 요소를 누르면 그 요소에 피드백을 남길 수 있다.
 * GAS 웹앱에서는 구글 시트에 저장하고, 로컬 개발 서버에서는 메모리에만 저장한다.
 */
function FeedbackPanel() {
  const close = usePanelStore((state) => state.close)
  const screen = useScreenName()
  const panelRef = useRef<HTMLElement>(null)
  const { picking, setPicking, target, setTarget, flash, highlights } = useElementPicker(panelRef, '피드백 대상')

  const [content, setContent] = useState('')
  /** 작성자 구분. 기본은 PM. 저장한 뒤에도 유지해 같은 사람이 이어서 쓰기 편하게 한다. */
  const [writer, setWriter] = useState<Writer>('PM')
  /** 팀원일 때 고른 이름. 처음에는 고르지 않은 상태라, 팀원이면 이름을 골라야 저장된다. */
  const [member, setMember] = useState<TeamMember | null>(null)
  /** 시트 작성자 칸에 들어갈 값. 팀원인데 이름을 안 골랐으면 null. */
  const author = writer === 'PM' ? 'PM' : member
  const feedbackList = useFeedbackStore((state) => state.list)
  const loading = useFeedbackStore((state) => state.loading)
  const loadError = useFeedbackStore((state) => state.loadError)
  const reload = useFeedbackStore((state) => state.load)
  const setFeedbackList = useFeedbackStore((state) => state.update)
  const [saving, setSaving] = useState(false)
  const [actionError, setError] = useState<string | null>(null)
  const error = actionError ?? loadError

  const screenFeedback = feedbackList.filter((feedback) => feedback.screen === screen)

  // 패널이 열릴 때 한 번 새로 불러온다.
  useEffect(() => {
    void reload()
  }, [reload])

  const save = async () => {
    if (!target || !content.trim() || !author) return
    setSaving(true)
    setError(null)
    try {
      const saved = await createFeedback({
        writer: author,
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

  /** 상태를 바꾼다. '접수'면 '확인'으로, '확인'이면 다시 '접수'로(확인 취소). */
  const toggleStatus = async (feedback: Feedback) => {
    const status: FeedbackStatus = feedback.status === '확인' ? '접수' : '확인'
    setError(null)
    try {
      await updateFeedbackStatus(feedback.id, status)
      setFeedbackList((list) => list.map((item) => (item.id === feedback.id ? { ...item, status } : item)))
    } catch (e) {
      setError(`상태를 바꾸지 못했습니다. ${String(e)}`)
    }
  }

  const showElement = (feedback: Feedback) =>
    setError(flash(feedback.selector) ? null : '이 요소를 지금 화면에서 찾지 못했습니다.')

  return (
    <>
      {highlights}
      <SidePanel panelRef={panelRef} title="피드백" onClose={close}>
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4">
          <p className="text-xs text-gray-500">
            화면 <span className="font-medium text-gray-900">{screen}</span>
          </p>
          <TargetField target={target} picking={picking} onPick={setPicking} pickingText="피드백할 요소를 누르세요 (ESC 취소)" />
          <PillSelect label="작성자" options={writers} value={writer} onChange={setWriter} />
          {writer === '팀원' && <PillSelect label="이름" options={teamMembers} value={member} onChange={setMember} />}
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={target ? '의견을 적어 주세요 (마크다운 사용 가능)' : '먼저 요소를 선택하세요'}
            disabled={!target}
            rows={4}
            className="resize-none text-sm"
          />
          <button type="button" onClick={save} disabled={!target || !content.trim() || !author || saving}>
            {saving ? '저장 중…' : '저장'}
          </button>
          {writer === '팀원' && !member && <small>팀원 이름을 골라야 저장할 수 있습니다.</small>}
          {error && <p className="text-xs text-red-600">{error}</p>}
          {!isGas() && <small>로컬 개발 환경이라 시트 대신 임시로 저장합니다. 새로고침하면 사라집니다.</small>}
        </div>

        <ListHeader title={`이 화면의 피드백 ${screenFeedback.length}건`} loading={loading} onReload={reload} />
        <ul className="flex-1 overflow-y-auto px-4 pb-4">
          {screenFeedback.length === 0 && !loading && (
            <li className="py-6 text-center text-sm text-gray-400">아직 피드백이 없습니다.</li>
          )}
          {screenFeedback.map((feedback) => (
            <li key={feedback.id} className="flex items-start gap-1 border-b border-gray-100 last:border-b-0">
              {/* 누르면 그 요소를 화면에서 강조한다. 안에 마크다운(문단, 목록, 링크)이 들어가 button 대신 div로 만든다. */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => showElement(feedback)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  showElement(feedback)
                }}
                className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 py-2.5 text-left hover:bg-gray-50"
              >
                <span className="flex items-center justify-between gap-2 text-xs">
                  <WriterBadge writer={feedback.writer} />
                  <span className="min-w-0 flex-1 truncate font-medium text-[#9E1F24]" title={feedback.selector}>
                    {feedback.element}
                  </span>
                  <span
                    className={`shrink-0 rounded-xs px-1.5 py-0.5 ${
                      feedback.status === '확인' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {feedback.status}
                  </span>
                </span>
                <Markdown>{feedback.content}</Markdown>
                <span className="text-xs text-gray-400">{feedback.createdAt}</span>
              </div>
              <span className="mt-2 flex flex-col items-center gap-1">
                <DeleteButton label="피드백 삭제" onClick={() => remove(feedback)} />
                <StatusButton confirmed={feedback.status === '확인'} onClick={() => toggleStatus(feedback)} />
              </span>
            </li>
          ))}
        </ul>
      </SidePanel>
    </>
  )
}

/** 확인 처리 버튼. 확인 전이면 '확인', 확인한 뒤면 '취소'(다시 접수로). */
function StatusButton({ confirmed, onClick }: { confirmed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={confirmed ? '피드백 확인 취소' : '피드백 확인'}
      className={`shrink-0 rounded-xs px-1.5 py-0.5 text-xs ${
        confirmed
          ? 'bg-transparent text-gray-500 ring-1 ring-gray-300 hover:bg-gray-100'
          : 'bg-green-600 text-white hover:bg-green-700'
      }`}
    >
      {confirmed ? '취소' : '확인'}
    </button>
  )
}

/** 작성자 표시(PM 또는 팀원 이름). PM은 진하게 눈에 띄게, 팀원은 연하게. */
function WriterBadge({ writer }: { writer: string }) {
  return (
    <span
      className={`shrink-0 rounded-xs px-1.5 py-0.5 font-semibold ${
        writer === 'PM' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600'
      }`}
    >
      {writer}
    </span>
  )
}

export default FeedbackPanel
