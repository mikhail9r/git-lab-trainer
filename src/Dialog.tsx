import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog({ title, children, close }: {
  title: string, children: ReactNode, close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog ref={dialog} onCancel={close} aria-labelledby="dialog-title"
      onClick={event => { if (event.target === dialog.current) close() }}>
      <div className="dialog-content">
        <div className="dialog-title">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-button" aria-label="Закрыть" onClick={close}><X /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
