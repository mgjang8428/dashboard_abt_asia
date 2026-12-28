import type { ReactNode } from 'react'

/** 화면의 내용 영역. 넓은 창에서는 80% 너비로 가운데에 두고, 좁은 창에서는 80rem까지 창을 다 쓴다. */
function Content({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex w-full max-w-[max(80%,80rem)] flex-col gap-4 p-6">{children}</main>
}

export default Content
