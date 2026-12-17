import { useHealthStore } from './stores/healthStore.ts'

function App() {
  const message = useHealthStore((state) => state.message)
  const checkHealth = useHealthStore((state) => state.checkHealth)

  return (
    <>
      <h1 className="text-2xl">Dashboard - Abt Asia (test)</h1>
      <button onClick={checkHealth}>서버 호출</button>
      <p>{message}</p>
    </>
  )
}

export default App
