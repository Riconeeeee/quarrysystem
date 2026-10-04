import { createContext, useContext, useState, useCallback, useMemo } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

const ToastContext = createContext(null)
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const dismiss = (id) => setItems((i) => i.filter((t) => t.id !== id))
  const push = useCallback((type, message) => {
    const id = Math.random().toString(36).slice(2)
    setItems((i) => [...i, { id, type, message }])
    setTimeout(() => setItems((i) => i.filter((t) => t.id !== id)), 5000)
  }, [])
  const api = useMemo(() => ({
    success: (m) => push('success', m), error: (m) => push('error', m), info: (m) => push('info', m),
  }), [push])
  const Icon = { success: CheckCircle2, error: AlertCircle, info: Info }
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts no-print" role="status" aria-live="polite">
        {items.map((t) => { const I = Icon[t.type]; return (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <I size={18} /><span>{t.message}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss"><X size={14} /></button>
          </div>) })}
      </div>
    </ToastContext.Provider>
  )
}
