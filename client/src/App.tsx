import { useState } from 'react'
import { api } from './api/api.ts'

function App() {
  const [message, setMessage] = useState('아직 호출 안 함')


const checkHealth = () => {
  setMessage('호출 중...')
  api(
    { method: 'GET', url: '/health' },
    (res) => setMessage(`${res.status}: ${res.data}`),
    (error) => setMessage(`실패: ${error.message}`),
  )
}

  return (
    <>
      <h1>Dashboard - Abt Asia (test)</h1>
      <button onClick={checkHealth}>서버 호출</button>
      <p>{message}</p>
    </>
  )
}

export default App