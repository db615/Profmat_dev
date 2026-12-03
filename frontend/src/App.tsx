import AuthGate from './features/auth/AuthGate'
import { ConfirmProvider } from './components/feedback/ConfirmProvider'
import { ToastViewport } from './components/feedback/ToastViewport'

export default function App() {
  return (
    <ConfirmProvider>
      <AuthGate />
      <ToastViewport />
    </ConfirmProvider>
  )
}
