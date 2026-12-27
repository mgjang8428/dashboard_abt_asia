import type { ApplicantStage } from '../../../../../../model/recruit/postingApi.ts'
import type { CardDrag } from '../hooks/useCardDrag.ts'

/** 놓을 자리의 색. 끄는 동안 놓을 수 있는 자리에 테두리를 두르고, 올라간 자리는 색을 바꾼다. */
export function dropStyle(drag: CardDrag | undefined, stage: ApplicantStage, base: string): string {
  if (!drag?.from || drag.from === stage) return base
  return drag.over === stage
    ? 'bg-blue-100 outline-2 outline-blue-600'
    : `${base} outline-2 outline-blue-300 outline-dashed`
}
