import { useState, type DragEvent } from 'react'
import { useStore } from 'zustand'
import type { ApplicantStage } from '../../../../../../model/recruit/postingApi.ts'
import { createDragStore } from '../../../../../../store/recruit/dragStore.ts'

/** 카드를 끌어 옮기는 상태와, 카드와 놓을 자리에 연결할 속성. */
export function useCardDrag(move: (applicantId: number, stage: ApplicantStage) => void) {
  const [store] = useState(() => createDragStore(move))
  const from = useStore(store, (s) => s.from)
  const over = useStore(store, (s) => s.over)

  return {
    from,
    over,
    /** 저장 중인 카드는 끌 수 없다. */
    source: (card: { applicant_id: number; stage: ApplicantStage; saving: boolean }) => ({
      draggable: !card.saving,
      onDragStart: (event: DragEvent) => {
        event.dataTransfer.effectAllowed = 'move'
        store.getState().start(card, event.dataTransfer)
      },
      onDragEnd: () => store.getState().end(),
    }),
    /** 칸 전체가 놓는 자리다. 카드 위의 이벤트도 여기로 올라온다. */
    target: (stage: ApplicantStage) => {
      const accept = (event: DragEvent) => {
        if (store.getState().enter(stage, event.dataTransfer)) event.preventDefault()
      }
      return {
        onDragEnter: accept,
        onDragOver: accept,
        onDragLeave: (event: DragEvent) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) store.getState().leave(stage)
        },
        onDrop: (event: DragEvent) => {
          if (store.getState().drop(stage, event.dataTransfer)) event.preventDefault()
        },
      }
    },
  }
}

export type CardDrag = ReturnType<typeof useCardDrag>
