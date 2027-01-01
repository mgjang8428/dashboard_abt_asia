import { AI_NAMES, type AiProvider } from '../../../../model/aiProvider.ts'
import type { AutofillField, AutofillMark } from '../../../../model/recruit/resumeAutofill.ts'
import { markId } from './markId.ts'

interface Props {
  name: AutofillField
  mark?: AutofillMark
  /** 지금 칸의 값. */
  value: string
  /** 값을 읽은 AI. */
  readBy: AiProvider | null
  /** 출처는 화면 낭독기에만 읽힌다. 이전 값은 보인다. */
  quiet?: boolean
}

/** 자동으로 바꾼 칸의 표시와 이전 값. 읽은 값이 이전 값과 같으면 이전 값은 숨긴다. */
function MarkNote({ name, mark, value, readBy, quiet }: Props) {
  if (!mark || !readBy) return null

  const previous = mark.previous.trim() && mark.previous.trim() !== value.trim() ? mark.previous : null
  // 경력 요약의 이전 값은 길어서 눌러 펼친다
  const folded = name === 'career_summary'

  return (
    <div id={markId(name)} className="text-xs break-all text-blue-700">
      <span className={quiet ? 'sr-only' : undefined}>{AI_NAMES[readBy]}가 이력서에서 읽음</span>
      {previous && !folded && (
        <span>
          {!quiet && ' · '}이전 값: {previous}
        </span>
      )}
      {previous && folded && (
        <details>
          <summary className="cursor-pointer">이전 값 보기</summary>
          <p className="whitespace-pre-wrap text-gray-600">{previous}</p>
        </details>
      )}
    </div>
  )
}

export default MarkNote
