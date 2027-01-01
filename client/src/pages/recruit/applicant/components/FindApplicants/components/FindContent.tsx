import { useId, useRef } from 'react'
import type { useFindApplicants } from '../hooks/useFindApplicants.ts'
import PersonRow from './PersonRow.tsx'
import SkillToggle from './SkillToggle.tsx'

interface Props {
  finder: ReturnType<typeof useFindApplicants>
  /** 제목의 id. 틀의 이름으로 쓴다. */
  titleId: string
  onClose: () => void
}

/** 패널과 창이 함께 쓰는 내용. */
function FindContent({ finder, titleId, onClose }: Props) {
  const inputId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const { query, skills, state, loadError, people, emptyText, busy, search, toggle, retry, ask, dismiss, add } =
    finder

  /** 누른 버튼이 사라지므로 초점을 안에 남긴다. */
  function keepFocus() {
    closeRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 id={titleId} className="font-bold">
            지난 지원자 찾기
          </h4>
          <p className="mt-1 text-xs text-gray-500">전에 불합격한 분 중 스킬이 맞는 분을 찾아요</p>
        </div>
        <button
          ref={closeRef}
          type="button"
          aria-label="닫기"
          onClick={onClose}
          className="-mt-1 -mr-1 shrink-0 bg-transparent px-2 py-1 text-lg text-gray-600 hover:bg-gray-100"
        >
          ✕
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="font-semibold">
          스킬
        </label>
        <input
          id={inputId}
          value={query}
          onChange={(event) => search(event.target.value)}
          placeholder="예: 포토샵, Photoshop"
          autoComplete="off"
          className="w-full rounded-lg border border-gray-300 px-3 py-2.5"
        />
        <div className="flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <SkillToggle key={skill.name} label={skill.name} pressed={skill.picked} onClick={() => toggle(skill.name)} />
          ))}
        </div>
      </div>

      {state === 'loading' && <p className="text-gray-500">불러오는 중</p>}

      {state === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-red-700">
            {loadError}
          </p>
          <button type="button" onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {state === 'done' && (
        <>
          <p className="font-bold">{people.length}명</p>
          {people.length === 0 && <p className="text-gray-500">{emptyText}</p>}
          {people.length > 0 && (
            <ul className="-mt-2 flex flex-col divide-y divide-gray-200 border-y border-gray-200">
              {people.map((person) => (
                <PersonRow
                  key={person.applicant_id}
                  person={person}
                  busy={busy}
                  onAsk={() => ask(person.applicant_id)}
                  onDismiss={dismiss}
                  onAdd={() => {
                    keepFocus()
                    add(person.applicant_id)
                  }}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

export default FindContent
