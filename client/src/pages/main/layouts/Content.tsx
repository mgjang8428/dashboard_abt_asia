import type { ReactNode } from 'react'
import { useMenuStore, type SelectedMenu } from '../../../stores/menuStore.ts'
import Dashboard from '../contents/dashboard/Dashboard.tsx'

/** 메뉴별 화면. 키는 '대분류 > 소메뉴', 소메뉴가 없으면 '대분류'. 화면을 추가하면 여기에 등록한다. */
const contents: Record<string, ReactNode> = {
  '경영 대시보드': <Dashboard />,
}

/** 메뉴 아래 본문. 선택된 메뉴에 따라 내용이 바뀐다. */
function Content() {
  const selected = useMenuStore((state) => state.selected)

  if (!selected) {
    // 아무 메뉴도 선택하지 않았으면 남은 영역 가운데에 안내 문구를 보여준다.
    return (
      <section className="flex flex-1 items-center justify-center p-6">
        <p className="text-gray-500">상단 메뉴를 선택해주세요</p>
      </section>
    )
  }

  return (
    <section className="flex-1 p-6">
      <SelectedContent selected={selected} />
    </section>
  )
}

/** 선택된 메뉴의 화면. 아직 만들지 않은 화면은 메뉴 이름만 보여준다. */
function SelectedContent({ selected }: { selected: SelectedMenu }) {
  const key = selected.sub ? `${selected.menu} > ${selected.sub}` : selected.menu
  return <>{contents[key] ?? key}</>
}

export default Content
