import { createStore } from 'zustand/vanilla'
import type { ApplicantStage } from '../../model/recruit/postingApi.ts'

/** 이 앱에서 끌기 시작한 카드만 알아보려고 따로 정한 형식. 다른 창에서 끌어온 글이나 파일은 무시한다. */
export const CARD_TYPE = 'application/x-applicant-card'

/** 브라우저의 DataTransfer 중 쓰는 것. */
export interface Transfer {
  types: readonly string[]
  setData: (type: string, value: string) => void
}

interface DraggedCard {
  applicant_id: number
  stage: ApplicantStage
}

export interface DragState {
  /** 끌고 있는 카드의 단계. 끌고 있지 않으면 null. */
  from: ApplicantStage | null
  /** 카드가 올라가 있는 놓을 자리. */
  over: ApplicantStage | null
  start: (card: DraggedCard, transfer: Transfer) => void
  /** 놓을 수 있는 자리면 true. */
  enter: (stage: ApplicantStage, transfer: Transfer) => boolean
  leave: (stage: ApplicantStage) => void
  /** 놓을 수 있는 자리에 놓았으면 옮긴다. */
  drop: (stage: ApplicantStage, transfer: Transfer) => boolean
  end: () => void
}

/**
 * 카드 끌기의 상태. 보드마다 하나씩 만든다.
 * Chrome은 dragstart 중에 화면이 바뀌면 끌기를 끝내므로, 화면에 쓰는 from은 다음 차례에 바꾼다.
 */
export function createDragStore(move: (applicantId: number, stage: ApplicantStage) => void) {
  let card: DraggedCard | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  return createStore<DragState>()((set, get) => {
    const accepts = (stage: ApplicantStage, transfer: Transfer) =>
      card !== null && card.stage !== stage && transfer.types.includes(CARD_TYPE)

    return {
      from: null,
      over: null,

      start(dragged, transfer) {
        card = dragged
        transfer.setData(CARD_TYPE, String(dragged.applicant_id))
        timer = setTimeout(() => set({ from: dragged.stage }))
      },

      enter(stage, transfer) {
        if (!accepts(stage, transfer)) return false
        if (get().over !== stage) set({ over: stage })
        return true
      },

      leave(stage) {
        if (get().over === stage) set({ over: null })
      },

      drop(stage, transfer) {
        const dropped = accepts(stage, transfer) ? card : null
        get().end()
        if (!dropped) return false
        move(dropped.applicant_id, stage)
        return true
      },

      end() {
        clearTimeout(timer)
        card = null
        set({ from: null, over: null })
      },
    }
  })
}
