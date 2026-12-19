import { useRouteStore } from './stores/routeStore.ts'
import Login from './pages/Login.tsx'
import Main from './pages/main/Main.tsx'
import PrototypeControl from './prototype/PrototypeControl.tsx'
import PrototypeBadge from './prototype/PrototypeBadge.tsx'
import ReviewPanels from './prototype/review/ReviewPanels.tsx'

function App() {
  return (
    <>
      <CurrentPage />
      {/* 시연용 조작 버튼. 어떤 페이지에서든 항상 보인다. */}
      <PrototypeControl />
      {/* 프로토타입 버전 표시. 어떤 페이지에서든 화면 하단 가운데에 보인다. */}
      <PrototypeBadge />
      {/* 설계·피드백 패널. 어떤 페이지에서든 오른쪽 가장자리에 손잡이가 붙어 있고, 패널은 하나만 열린다. */}
      <ReviewPanels />
    </>
  )
}

/** routeStore의 page에 맞는 페이지를 보여준다. */
function CurrentPage() {
  const page = useRouteStore((state) => state.page)

  switch (page) {
    case 'login':
      return <Login />
    case 'main':
      return <Main />
  }
}

export default App
