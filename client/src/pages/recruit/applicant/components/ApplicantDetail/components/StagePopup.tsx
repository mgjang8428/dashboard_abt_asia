import { useId, type FormEvent } from 'react'
import type { ApplicantStage } from '../../../../../../model/recruit/postingApi.ts'
import { useStageSelect } from '../hooks/useStageSelect.ts'

interface Props {
  stage: ApplicantStage
  onMove: (stage: ApplicantStage) => void
  onCancel: () => void
}

/** 그려지면 화면 오른쪽을 벗어난 만큼 왼쪽으로 당기고, 지금 단계에 초점을 둔다. */
function place(popup: HTMLFormElement | null) {
  if (!popup) return
  const over = popup.getBoundingClientRect().right - document.documentElement.clientWidth + 8
  if (over > 0) popup.style.marginLeft = `${-over}px`
  popup.querySelector<HTMLInputElement>('input:checked')?.focus()
}

/** 단계 칩 아래의 옮기는 창. 열 때마다 지금 단계에서 시작한다. */
function StagePopup({ stage, onMove, onCancel }: Props) {
  const name = useId()
  const { groups, value, unchanged, select, move } = useStageSelect(stage, onMove)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!unchanged) move()
  }

  return (
    <form
      ref={place}
      role="dialog"
      aria-label="단계 옮기기"
      onSubmit={handleSubmit}
      className="absolute top-full left-0 z-10 mt-1 w-60 max-w-[calc(100vw-1rem)] rounded-md border border-gray-200 bg-white p-2 shadow-xl"
    >
      {groups.map((options, index) => (
        <div key={index} className={index > 0 ? 'mt-1 border-t border-gray-200 pt-1' : ''}>
          {options.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 ${
                option.value === value ? 'bg-blue-50' : 'hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={option.value === value}
                onChange={() => select(option.value)}
              />
              <span className="flex-1">{option.label}</span>
              {option.current && <span className="text-xs text-gray-500">지금</span>}
            </label>
          ))}
        </div>
      ))}
      <div className="mt-2 flex justify-end gap-2 border-t border-gray-200 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          취소
        </button>
        <button type="submit" disabled={unchanged}>
          옮기기
        </button>
      </div>
    </form>
  )
}

export default StagePopup
