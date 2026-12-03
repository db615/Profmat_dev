import { AlertTriangle, CheckCircle2, CircleAlert, Info, X } from 'lucide-react'
import { useToastStore } from './toastStore'

const icons = {
  success: CheckCircle2,
  error: CircleAlert,
  warning: AlertTriangle,
  info: Info,
}

export function ToastViewport() {
  const toasts = useToastStore(state => state.toasts)
  const dismiss = useToastStore(state => state.dismiss)

  if (toasts.length === 0) return null

  return (
    <div className="toast-viewport" aria-live="polite" aria-label="Notifications">
      {toasts.map(item => {
        const Icon = icons[item.tone]
        return (
          <div
            key={item.id}
            className={`toast toast-${item.tone}`}
            role={item.tone === 'error' ? 'alert' : 'status'}
          >
            <Icon size={17} aria-hidden="true" />
            <div className="toast-copy">
              {item.title && <strong>{item.title}</strong>}
              <span>{item.message}</span>
            </div>
            <button
              className="toast-close"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
