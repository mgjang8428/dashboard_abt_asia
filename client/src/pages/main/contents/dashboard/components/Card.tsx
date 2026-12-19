import type { ReactNode } from 'react'

/** 경영 대시보드의 흰 테두리 칸. title을 주면 칸 위쪽에 소제목을 붙인다. */
function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="rounded-xs border border-gray-200 bg-white px-4 py-3">
      {title && <h5 className="mb-2">{title}</h5>}
      {children}
    </div>
  )
}

export default Card
