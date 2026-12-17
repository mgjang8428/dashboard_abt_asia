import { useState } from 'react'
import { api } from './api/api.ts'

function App() {
  const [message, setMessage] = useState('아직 호출 안 함')

  const checkHealth = async () => {
    setMessage('호출 중...')
    try {
      const res = await api.get<string>('/health')
      setMessage(`${res.status}: ${res.data}`)
    } catch (error) {
      setMessage(`실패: ${(error as Error).message}`)
    }
  }

  return (
    <>
      <h1 className="text-2xl">Dashboard - Abt Asia (test)</h1>
      <button onClick={checkHealth}>서버 호출</button>
      <p>{message}</p>
    </>
  )
}

export default App