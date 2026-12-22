import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { useAuthStore } from './auth/viewmodel/authStore.ts'

// code는 한 번만 쓸 수 있으므로, 두 번 실행될 수 있는 컴포넌트 안이 아니라 여기서 시작한다
void useAuthStore.getState().start()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
