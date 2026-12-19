/** 회색 바탕 위에 로고 색(#9E1F24) 막대. percent는 0~100. */
function ProgressBar({ percent }: { percent: number }) {
  return (
    <div className="h-2 rounded-full bg-gray-100">
      <div className="h-2 rounded-full bg-[#9E1F24]" style={{ width: `${percent}%` }} />
    </div>
  )
}

export default ProgressBar
