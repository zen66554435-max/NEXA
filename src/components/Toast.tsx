/* eslint-disable react-refresh/only-export-components -- this module intentionally exports its provider and hook together. */
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';

type Kind = 'success' | 'error' | 'info';
type ToastItem = { id: number; message: string; kind: Kind };

type ToastContextValue = { push: (message: string, kind?: Kind) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const push = useCallback((message: string, kind: Kind = 'info') => {
    const id = ++counter.current;
    setItems((prev) => [...prev, { id, message, kind }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <div
            key={t.id}
            className="glass pointer-events-auto flex animate-pop items-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-medium shadow-2xl"
            role="status"
          >
            {t.kind === 'success' && <CheckCircle2 className="size-4 text-emerald-400" />}
            {t.kind === 'error' && <XCircle className="size-4 text-rose-400" />}
            {t.kind === 'info' && <Info className="size-4 text-gold-300" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
