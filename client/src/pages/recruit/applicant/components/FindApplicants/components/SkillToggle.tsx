/** 알약 모양의 고르는 버튼. 고른 것은 파란색이다. */
function SkillToggle({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`rounded-full px-3 py-1 text-xs wrap-anywhere ${pressed ? '' : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}
    >
      {label}
    </button>
  )
}

export default SkillToggle
