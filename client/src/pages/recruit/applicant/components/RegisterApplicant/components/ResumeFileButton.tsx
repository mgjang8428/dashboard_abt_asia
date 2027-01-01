interface Props {
  /** 버튼에 보이는 글자. */
  text: string
  label: string
  disabled: boolean
  className: string
  onPick: (file: File) => void
}

/** 파일을 고르는 버튼. 기본 파일 입력은 고른 이름을 따로 보여주므로 숨기고 이름표를 버튼처럼 쓴다. */
function ResumeFileButton({ text, label, disabled, className, onPick }: Props) {
  return (
    <label
      className={`shrink-0 cursor-pointer rounded-md has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-blue-600 ${className}`}
    >
      {text}
      <input
        type="file"
        accept=".pdf,application/pdf"
        aria-label={label}
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          const picked = event.target.files?.[0]
          // 같은 파일을 다시 골라도 읽게 비운다
          event.target.value = ''
          if (picked) onPick(picked)
        }}
      />
    </label>
  )
}

export default ResumeFileButton
