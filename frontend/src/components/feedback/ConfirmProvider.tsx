import { useCallback, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Modal } from './Modal'
import { ConfirmContext } from './confirmContext'
import type { ConfirmFn, ConfirmOptions } from './confirmContext'

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((value: boolean) => void) | null>(null)

  const confirm = useCallback<ConfirmFn>(options => {
    resolver.current?.(false)
    return new Promise(resolve => {
      resolver.current = resolve
      setRequest(typeof options === 'string' ? { title: options } : options)
    })
  }, [])

  const settle = (value: boolean) => {
    const resolve = resolver.current
    resolver.current = null
    setRequest(null)
    resolve?.(value)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && (
        <Modal
          open
          onClose={() => settle(false)}
          title={request.title}
          description={request.message}
          footer={
            <>
              <button className="secondary-button" onClick={() => settle(false)}>
                {request.cancelLabel || 'Cancel'}
              </button>
              <button
                className={request.tone === 'danger' ? 'danger-button' : 'primary-button'}
                onClick={() => settle(true)}
              >
                {request.confirmLabel || 'Confirm'}
              </button>
            </>
          }
        />
      )}
    </ConfirmContext.Provider>
  )
}
