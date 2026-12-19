import { usePanelStore } from './panelStore.ts'
import PanelHandles from './PanelHandles.tsx'
import FeedbackPanel from './FeedbackPanel.tsx'
import DesignPanel from './DesignPanel.tsx'

/** 오른쪽 프로토타입 패널들(설계, 피드백). 손잡이는 늘 보이고, 패널은 한 번에 하나만 열린다. */
function ReviewPanels() {
  const openPanel = usePanelStore((state) => state.openPanel)
  return (
    <>
      <PanelHandles />
      {openPanel === 'design' && <DesignPanel />}
      {openPanel === 'feedback' && <FeedbackPanel />}
    </>
  )
}

export default ReviewPanels
