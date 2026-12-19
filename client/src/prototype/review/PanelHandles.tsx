import { usePanelStore, type ReviewPanel } from './panelStore.ts'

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
 */
function PanelHandles() {
  const openPanel = usePanelStore((state) => state.openPanel)
  const toggle = usePanelStore((state) => state.toggle)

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
          className={`flex h-20 w-9 items-center justify-center rounded-l-md rounded-r-none p-0 text-sm font-semibold shadow-lg [writing-mode:vertical-rl] ${
            openPanel === panel ? openColor : color
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export default PanelHandles
