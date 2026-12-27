import type { ReactNode } from 'react'

/** 화면의 내용 영역. */
function Content({ children }: { children: ReactNode }) {
  return <main className="flex flex-col gap-4 p-6">{children}</main>
}

export default Content
