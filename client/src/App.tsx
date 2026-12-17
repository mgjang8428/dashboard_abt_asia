import { useState } from 'react'

function App() {
  const [message, setMessage] = useState('아직 호출 안 함')

  const checkHealth = () => {
    const run = window.google?.script.run
    if (!run) {
      setMessage('GAS 환경이 아닙니다')
      return
    }

    setMessage('호출 중...')
    run
      .withSuccessHandler((res) => setMessage(`${res.status}: ${res.data}`))
      .withFailureHandler((error) => setMessage(`실패: ${error.message}`))
      .serverApi({ method: 'GET', url: '/health' })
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