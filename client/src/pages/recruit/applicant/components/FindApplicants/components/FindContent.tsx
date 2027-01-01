import { useId, useRef } from 'react'
import type { useFindApplicants } from '../hooks/useFindApplicants.ts'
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
  const { query, skills, state, loadError, people, emptyText, busy, search, toggle, retry, add, cancel } = finder

  /** 누른 버튼이 사라지므로 초점을 안에 남긴다. */
  function keepFocus() {
    closeRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 id={titleId} className="font-bold">
            지난 지원자 찾기
          </h4>
          <p className="text-gray-500">전에 불합격한 분 중 스킬이 맞는 분을 찾아요</p>
        </div>
        <button
          ref={closeRef}
          type="button"
          aria-label="닫기"
          onClick={onClose}
          className="shrink-0 bg-transparent px-2 py-1 text-gray-500 hover:bg-gray-100"
        >
          ✕
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="font-semibold">
          스킬
        </label>
        <input
          id={inputId}
          value={query}
          onChange={(event) => search(event.target.value)}
          placeholder="예: 포토샵, 일본어"
          autoComplete="off"
          className="w-full rounded-md border border-gray-300 px-3 py-2"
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
          <p className="font-semibold">{people.length}명</p>
          {people.length === 0 && <p className="text-gray-500">{emptyText}</p>}
          <ul className="flex flex-col divide-y divide-gray-200 border-t border-gray-200">
            {people.map((person) => (
              <li key={person.applicant_id} className="flex flex-col gap-1.5 py-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 wrap-anywhere">
                    <p className="font-bold">{person.name}</p>
                    <p className="text-gray-500">{person.summary}</p>
                  </div>
                  {person.added ? (
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-semibold text-green-700">추가됨</span>
                      {person.added.cancelable && (
                        <button
                          type="button"
                          disabled={busy || person.added.saving}
                          onClick={() => {
                            keepFocus()
                            cancel(person.added!.applicant_id)
                          }}
                          className="bg-transparent px-0 py-0 text-gray-500 underline hover:bg-transparent hover:text-gray-700"
                        >
                          취소
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        keepFocus()
                        add(person.applicant_id)
                      }}
                      className="shrink-0 border border-blue-600 bg-white text-blue-600 hover:bg-blue-50"
                    >
                      이 공고에 추가
                    </button>
                  )}
                </div>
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
                {person.error && (
                  <p role="alert" className="text-red-700">
                    {person.error}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export default FindContent
