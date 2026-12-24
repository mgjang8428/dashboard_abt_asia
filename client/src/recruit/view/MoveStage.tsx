import type { ApplicantStage } from '../model/postingApi.ts'
import { useStageSelect } from '../viewmodel/useStageSelect.ts'

interface Props {
  stage: ApplicantStage
  saving: boolean
  onMove: (stage: ApplicantStage) => void
}

/** 단계를 골라 옮긴다. 끌기를 할 수 없는 키보드와 터치에서도 옮길 수 있다. */
function MoveStage({ stage, saving, onMove }: Props) {
  const { options, value, unchanged, select, move } = useStageSelect(stage, onMove)

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2">
        옮길 단계
        <select value={value} onChange={(event) => select(event.target.value)} disabled={saving}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={move} disabled={saving || unchanged}>
        {saving ? '저장 중...' : '옮기기'}
      </button>
    </div>
  )
}

export default MoveStage
