import type { FormEvent } from 'react'
import type { Memo } from '../../../../hooks/boardDisplay.ts'
import { useDisclosure } from '../../../../hooks/useDisclosure.ts'

interface Props {
  memo: Memo
  /** 이 지원자를 저장하는 중. */
  saving: boolean
  onChange: (value: string) => void
  onCancel: () => void
  onSave: () => void
}

/** 한 줄 메모. 글로 보여주고, 수정을 누르면 입력 칸으로 바꾼다. */
function MemoField({ memo, saving, onChange, onCancel, onSave }: Props) {
  // 남아 있던 초안을 다시 볼 때는 초점을 가져오지 않고, 수정을 눌렀을 때만 가져온다
  const { isOpen: pressed, open: press } = useDisclosure()

  function edit() {
    press()
    onChange(memo.value)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onSave()
  }

  return (
    <section aria-label="메모" className="flex min-w-0 flex-col gap-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h5 className="text-sm">메모</h5>
        {!memo.editing && (
          <button
            type="button"
            onClick={edit}
            disabled={saving}
            className="border border-gray-300 bg-white px-2.5 py-1 text-xs text-gray-700 hover:bg-gray-50"
          >
            수정
          </button>
        )}
      </div>
      <div className="flex flex-col gap-2 rounded-md bg-gray-100 p-3">
        {memo.editing ? (
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
            <input
              aria-label="메모"
              autoFocus={pressed}
              className="w-full min-w-0"
              maxLength={memo.maxLength}
              value={memo.value}
              onChange={(event) => onChange(event.target.value)}
              disabled={saving}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                disabled={saving}
                className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              >
                취소
              </button>
              <button type="submit" disabled={saving || memo.unchanged}>
                저장
              </button>
            </div>
          </form>
        ) : (
          <>
            {memo.value ? (
              <p className="whitespace-pre-wrap wrap-anywhere">{memo.value}</p>
            ) : (
              <p className="text-gray-500">메모가 없습니다</p>
            )}
            {memo.updatedText && <p className="text-xs text-gray-500">{memo.updatedText}</p>}
          </>
        )}
        {memo.error && (
          <p role="alert" className="text-red-700">
            {memo.error}
          </p>
        )}
      </div>
    </section>
  )
}

export default MemoField
