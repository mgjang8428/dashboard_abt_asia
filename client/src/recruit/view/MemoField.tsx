import type { FormEvent } from 'react'
import type { Memo } from '../viewmodel/boardDisplay.ts'

interface Props {
  memo: Memo
  /** 이 지원자를 저장하는 중. */
  saving: boolean
  onChange: (value: string) => void
  onSave: () => void
}

/** 한 줄 메모 입력 칸과 저장. */
function MemoField({ memo, saving, onChange, onSave }: Props) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onSave()
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-3 flex flex-col gap-1 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <span className="shrink-0">메모</span>
          <input
            className="min-w-0 flex-1"
            maxLength={memo.maxLength}
            value={memo.value}
            onChange={(event) => onChange(event.target.value)}
            disabled={saving}
          />
        </label>
        <button type="submit" disabled={saving || memo.unchanged}>
          저장
        </button>
      </div>
      {memo.error && (
        <p role="alert" className="text-red-700">
          {memo.error}
        </p>
      )}
    </form>
  )
}

export default MemoField
