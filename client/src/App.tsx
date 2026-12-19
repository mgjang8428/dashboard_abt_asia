import { useRouteStore } from './stores/routeStore.ts'
import Login from './pages/Login.tsx'
import Main from './pages/Main.tsx'

function App() {
  const page = useRouteStore((state) => state.page)

  switch (page) {
    case 'login':
      return <Login />
    case 'main':
      return <Main />
  }
}

export default App
