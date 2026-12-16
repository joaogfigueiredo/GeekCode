import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { create } from 'zustand';

/* ---------- Toasts ---------- */

type ToastTone = 'ok' | 'err' | 'info';
interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  body?: string;
}

const useToasts = create<{ toasts: Toast[] }>(() => ({ toasts: [] }));
let nextId = 1;

export function toast(tone: ToastTone, title: string, body?: string) {
  const id = nextId++;
  useToasts.setState((s) => ({ toasts: [...s.toasts.slice(-2), { id, tone, title, body }] }));
  setTimeout(() => useToasts.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 5200);
}

const TONE: Record<ToastTone, { icon: ReactNode; ring: string }> = {
  ok: { icon: <CheckCircle2 size={18} className="text-ok" />, ring: 'border-ok/35' },
  err: { icon: <AlertTriangle size={18} className="text-err" />, ring: 'border-err/35' },
  info: { icon: <Info size={18} className="text-cyan" />, ring: 'border-cyan/35' },
};

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`pointer-events-auto flex animate-rise gap-3 rounded-xl border bg-surface/95 p-3.5 shadow-2xl backdrop-blur ${TONE[t.tone].ring}`}>
          <div className="mt-0.5">{TONE[t.tone].icon}</div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink">{t.title}</p>
            {t.body && <p className="mt-0.5 text-[13px] leading-snug text-mute">{t.body}</p>}
          </div>
          <button
            type="button"
            className="h-6 w-6 shrink-0 rounded text-faint hover:text-ink"
            aria-label="Fechar aviso"
            onClick={() => useToasts.setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) }))}
          >
            <X size={14} className="mx-auto" />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ---------- Diálogo de confirmação (elemento <dialog> nativo) ---------- */

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  tone = 'primary',
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[28rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-canvas/75 backdrop:backdrop-blur-sm"
    >
      <div className="p-6">
        <h2 className="text-base font-semibold">{title}</h2>
        <div className="mt-2 text-sm leading-relaxed text-mute">{children}</div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3.5 py-2 text-sm text-mute hover:bg-surface-2 hover:text-ink">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={
              tone === 'danger'
                ? 'rounded-lg border border-err/50 bg-err/10 px-3.5 py-2 text-sm font-medium text-err hover:bg-err/20'
                : 'rounded-lg bg-cyan px-3.5 py-2 text-sm font-semibold text-canvas hover:bg-cyan-hover hover:shadow-glow'
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
