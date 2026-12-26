import { useState } from 'react'
import type { ApplicantStage } from '../model/postingApi.ts'
import { STAGE_OPTIONS } from './boardDisplay.ts'

/** 상세 패널에서 옮길 단계를 고르는 상태. 고르기 전에는 지금 단계다. */
export function useStageSelect(current: ApplicantStage, onMove: (stage: ApplicantStage) => void) {
  const [picked, setPicked] = useState<ApplicantStage | null>(null)
  const value = picked ?? current

  return {
    options: STAGE_OPTIONS,
    value,
    unchanged: value === current,
    select: (stage: string) => setPicked(stage as ApplicantStage),
    move: () => {
      setPicked(null)
      onMove(value)
    },
  }
}
