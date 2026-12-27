import { useState } from 'react'
import type { ApplicantStage } from '../../../../../../model/recruit/postingApi.ts'
import { STAGE_OPTIONS } from '../../../../hooks/boardDisplay.ts'

/** 구분선 아래에 따로 두는 단계. */
const CLOSED_STAGES: ApplicantStage[] = ['ON_HOLD', 'REJECTED']

/** 옮기는 창에서 옮길 단계를 고르는 상태. 고르기 전에는 지금 단계다. */
export function useStageSelect(current: ApplicantStage, onMove: (stage: ApplicantStage) => void) {
  const [picked, setPicked] = useState<ApplicantStage | null>(null)
  const value = picked ?? current

  const options = STAGE_OPTIONS.map((option) => ({ ...option, current: option.value === current }))

  return {
    /** 진행 단계와, 구분선 아래의 보류·불합격. */
    groups: [
      options.filter((option) => !CLOSED_STAGES.includes(option.value)),
      options.filter((option) => CLOSED_STAGES.includes(option.value)),
    ],
    value,
    unchanged: value === current,
    select: (stage: ApplicantStage) => setPicked(stage),
    move: () => {
      setPicked(null)
      onMove(value)
    },
  }
}
