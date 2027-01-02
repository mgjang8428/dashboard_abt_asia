import { useId, useRef } from 'react'
import { flushSync } from 'react-dom'
import type { useFindApplicants } from '../hooks/useFindApplicants.ts'

interface Props {
  person: ReturnType<typeof useFindApplicants>['people'][number]
  /** 누군가를 추가하는 중. */
  busy: boolean
  onAsk: () => void
  onDismiss: () => void
  onAdd: () => void
}

/** 지난 지원자 한 사람. 추가하기 전에 한 번 묻는다. */
function PersonRow({ person, busy, onAsk, onDismiss, onAdd }: Props) {
  const questionId = useId()
  const addRef = useRef<HTMLButtonElement>(null)
  const noRef = useRef<HTMLButtonElement>(null)

  // 누른 버튼이 사라지므로, 바로 다시 그리고 새로 생긴 버튼으로 초점을 옮긴다
  function ask() {
    flushSync(onAsk)
    noRef.current?.focus()
  }

  function dismiss() {
    flushSync(onDismiss)
    addRef.current?.focus()
  }

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
          <p className="font-bold text-gray-900">{person.name}</p>
          <p className="text-xs text-gray-500">{person.summary}</p>
          {person.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {person.skills.map((skill) => (
                <span
                  key={skill.name}
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    skill.picked ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {skill.name}
                </span>
              ))}
            </div>
          )}
        </div>
        {person.added && <span className="shrink-0 text-xs font-bold text-green-700">추가됨</span>}
        {!person.added && !person.confirming && (
          <button
            ref={addRef}
            type="button"
            disabled={busy}
            onClick={ask}
            className="shrink-0 rounded-lg border border-blue-600 bg-white px-3 text-xs font-semibold text-blue-600 hover:bg-blue-50"
          >
            이 공고에 추가
          </button>
        )}
      </div>
      {!person.added && person.confirming && (
        <div
          role="group"
          aria-labelledby={questionId}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 p-2.5"
        >
          <p id={questionId} className="min-w-0 text-xs font-bold wrap-anywhere text-gray-900">
            {person.name} 님을 추가할까요?
          </p>
          <div className="ml-auto flex shrink-0 gap-1.5">
            <button
              ref={noRef}
              type="button"
              onClick={dismiss}
              className="rounded-lg border border-gray-300 bg-white px-2.5 text-xs text-gray-700 hover:bg-gray-50"
            >
              아니요
            </button>
            <button type="button" disabled={busy} onClick={onAdd} className="rounded-lg px-3 text-xs font-semibold">
              추가
            </button>
          </div>
        </div>
      )}
      {person.error && (
        <p role="alert" className="text-red-700">
          {person.error}
        </p>
      )}
    </li>
  )
}

export default PersonRow
