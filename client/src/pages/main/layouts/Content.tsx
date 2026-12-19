import { useMenuStore } from '../../../stores/menuStore.ts'

/** 메뉴 아래 본문. 선택된 메뉴에 따라 내용이 바뀐다. 지금은 메뉴 이름만 보여준다. */
function Content() {
  const selected = useMenuStore((state) => state.selected)

  return <section className="flex-1 p-6">{selected}</section>
}

export default Content
