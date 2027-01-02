import { useRef } from 'react'
import { handleSkillEnter } from './skillEnter.ts'

interface Props {
  skills: string[]
  /** 적다 만 글자. */
  draft: string
  disabled: boolean
  /** 이력서에서 채운 칸. */
  marked: boolean
  onType: (text: string) => void
  onCommit: () => void
  onRemove: (skill: string) => void
}

/** 스킬을 하나씩 나눠 적는 칸. */
function SkillInput({ skills, draft, disabled, marked, onType, onCommit, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const background = disabled ? 'bg-gray-100' : marked ? 'bg-blue-50' : 'bg-white'

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor="applicant-skills">스킬</label>
      <div
        className={`flex flex-wrap items-center gap-1.5 rounded-md border px-2 py-1.5 focus-within:border-blue-600 focus-within:ring-1 focus-within:ring-blue-600 ${marked ? 'border-blue-300' : 'border-gray-300'} ${background}`}
      >
        {skills.map((skill) => (
          <span
            key={skill}
            className="flex max-w-full items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-sm text-gray-900"
          >
            <span className="min-w-0 break-all">{skill}</span>
            <button
              type="button"
              disabled={disabled}
              aria-label={`${skill} 빼기`}
              onClick={() => {
                onRemove(skill)
                inputRef.current?.focus()
              }}
              className="bg-transparent px-0.5 py-0 text-sm leading-none text-gray-500 hover:bg-transparent hover:text-gray-900"
            >
              ×
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id="applicant-skills"
          value={draft}
          disabled={disabled}
          placeholder={skills.length === 0 ? '예: 포토샵, 일본어' : undefined}
          onChange={(event) => onType(event.target.value)}
          onKeyDown={(event) => handleSkillEnter(event, onCommit)}
          onBlur={onCommit}
          className="min-w-24 flex-1 border-0 bg-transparent px-1 py-0.5 focus:ring-0 disabled:bg-transparent"
        />
      </div>
    </div>
  )
}

export default SkillInput
