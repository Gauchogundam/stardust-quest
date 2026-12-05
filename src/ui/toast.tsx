import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useGame } from './store';

interface Toast {
  message: string;
  onUndo: () => void;
}

interface Ctx {
  showUndo: (name: string, onUndo: () => void, opts?: { message?: string; ms?: number }) => void;
  hide: () => void;
}
const ToastContext = createContext<Ctx | null>(null);
export const useToast = () => {
  const c = useContext(ToastContext);
  if (!c) throw new Error('useToast outside provider');
  return c;
};

const HOLD_MS = 6000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { skin } = useGame();
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);
  const showUndo = useCallback(
    (name: string, onUndo: () => void, opts?: { message?: string; ms?: number }) => {
      clearTimeout(timer.current);
      setToast({ message: opts?.message ?? skin.labels.undoToast(name), onUndo });
      timer.current = setTimeout(() => setToast(null), opts?.ms ?? HOLD_MS);
    },
    [skin.labels],
  );
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={{ showUndo, hide }}>
      {children}
      {toast && (
        <div className="toast" role="status">
          <span className="grow">{toast.message}</span>
          <button
            className="btn small primary"
            onClick={() => {
              toast.onUndo();
              hide();
            }}
          >
            {skin.labels.undo}
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}
