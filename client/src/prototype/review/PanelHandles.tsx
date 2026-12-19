import { useEffect } from 'react'
import { usePanelStore, type ReviewPanel } from './panelStore.ts'
import { useFeedbackStore } from './feedbackStore.ts'
import { useScreenName } from './useScreenName.ts'

/** 손잡이 색. 설계는 파랑, 피드백은 로고 색. 열린 쪽은 흰 바탕에 같은 색 글씨. */
const handles: { panel: ReviewPanel; label: string; color: string; openColor: string }[] = [
  {
    panel: 'design',
    label: '설계',
    color: 'bg-blue-600 text-white hover:bg-blue-700',
    openColor: 'bg-white text-blue-600 ring-1 ring-blue-600',
  },
  {
    panel: 'feedback',
    label: '피드백',
    color: 'bg-[#9E1F24] text-white hover:bg-[#861a1f]',
    openColor: 'bg-white text-[#9E1F24] ring-1 ring-[#9E1F24]',
  },
]

/**
 * 오른쪽 가장자리의 패널 손잡이. 위에서부터 설계, 피드백.
 * 패널이 열리면 패널 왼쪽 옆으로 옮겨 붙어, 열린 채로 다른 패널로 바로 바꿀 수 있다.
 * 피드백 손잡이에는 지금 화면에서 아직 확인하지 않은('접수') 피드백 수를 띄운다.
 */
function PanelHandles() {
  const openPanel = usePanelStore((state) => state.openPanel)
  const toggle = usePanelStore((state) => state.toggle)
  const screen = useScreenName()
  const feedbackList = useFeedbackStore((state) => state.list)
  const loadFeedback = useFeedbackStore((state) => state.load)
  const unconfirmed = feedbackList.filter((feedback) => feedback.screen === screen && feedback.status === '접수').length

  // 패널을 열기 전에도 숫자가 보이도록 처음에 한 번 불러온다.
  useEffect(() => {
    void loadFeedback()
  }, [loadFeedback])

  return (
    <div
      data-review-handle
      className={`fixed top-1/2 z-[60] flex -translate-y-1/2 flex-col gap-6 ${openPanel ? 'right-80' : 'right-0'}`}
    >
      {handles.map(({ panel, label, color, openColor }) => (
        <button
          key={panel}
          type="button"
          onClick={() => toggle(panel)}
          aria-pressed={openPanel === panel}
          // 글자 수가 달라도 크기가 같도록 높이와 너비를 고정하고 글자는 가운데 둔다.
          className={`relative flex h-20 w-9 items-center justify-center rounded-l-md rounded-r-none p-0 text-sm font-semibold shadow-lg [writing-mode:vertical-rl] ${
            openPanel === panel ? openColor : color
          }`}
        >
          {label}
          {panel === 'feedback' && unconfirmed > 0 && (
            <span
              aria-label={`확인하지 않은 피드백 ${unconfirmed}건`}
              className="absolute -top-2 -left-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-gray-900 px-1 text-xs font-bold text-white [writing-mode:horizontal-tb]"
            >
              {unconfirmed}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

export default PanelHandles
