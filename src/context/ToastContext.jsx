import { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle, Info } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message: String(message), type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3500);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        id="toastContainer"
        aria-live="polite"
        className="fixed top-5 left-1/2 -translate-x-1/2 z-[80] flex flex-col gap-2 max-w-sm w-[90vw] pointer-events-none"
      >
        {toasts.map((toast) => {
          const borderClass =
            toast.type === 'success'
              ? 'border-emerald-500/40 text-emerald-400'
              : toast.type === 'error'
                ? 'border-rose-500/40 text-rose-400'
                : 'border-gold-500/40 text-gold-400';

          const Icon =
            toast.type === 'success'
              ? CheckCircle
              : toast.type === 'error'
                ? AlertTriangle
                : Info;

          return (
            <div
              key={toast.id}
              className={`backdrop-blur-md border rounded-2xl p-3.5 shadow-2xl flex items-center gap-3 text-xs font-bold pointer-events-auto transition-all duration-300 bg-slate-900/95 dark:bg-[#0c1427]/95 ${borderClass}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{toast.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
