import { CheckCircle2, Circle, CircleDot, Lock } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { Difficulty } from '../../types/curriculum';

export type ExerciseStatus = 'done' | 'attempted' | 'todo' | 'locked';

export function StatusIcon({ status, size = 18 }: { status: ExerciseStatus; size?: number }) {
  switch (status) {
    case 'done':
      return <CheckCircle2 size={size} className="shrink-0 text-ok" aria-label="Concluído" />;
    case 'attempted':
      return <CircleDot size={size} className="shrink-0 text-sky" aria-label="Em andamento" />;
    case 'locked':
      return <Lock size={size - 2} className="shrink-0 text-faint" aria-label="Bloqueado" />;
    default:
      return <Circle size={size} className="shrink-0 text-faint" aria-label="Pendente" />;
  }
}

const DIFFICULTY_STYLE: Record<Difficulty, string> = {
  Essencial: 'text-cyan border-cyan/30 bg-cyan/8',
  Intermediário: 'text-sky border-sky/30 bg-sky/8',
  Avançado: 'text-err border-err/30 bg-err/8',
};

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium tracking-wide ${DIFFICULTY_STYLE[difficulty]}`}>
      {difficulty}
    </span>
  );
}

type ButtonVariant = 'primary' | 'ghost' | 'outline' | 'danger';

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    'bg-cyan text-canvas font-semibold hover:bg-cyan-hover hover:shadow-glow disabled:bg-surface-3 disabled:text-faint disabled:shadow-none',
  outline: 'border border-line-strong text-ink hover:border-cyan/60 hover:text-cyan disabled:text-faint disabled:border-line',
  ghost: 'text-mute hover:text-ink hover:bg-surface-2 disabled:text-faint',
  danger: 'border border-err/40 text-err hover:bg-err/10 disabled:opacity-50',
};

export function Button({
  variant = 'outline',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; children: ReactNode }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm transition-[background-color,color,border-color,box-shadow] duration-150 disabled:cursor-not-allowed ${VARIANT[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/** Barra de progresso fina com a cor da fase. */
export function ProgressBar({ value, max, color, label }: { value: number; max: number; color: string; label: string }) {
  const pct = max === 0 ? 0 : Math.round((value / max) * 100);
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${pct}%`, background: color, boxShadow: pct > 0 ? `0 0 10px ${color}66` : undefined }}
      />
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line-strong bg-surface-2 px-1 font-mono text-[10px] text-mute">{children}</kbd>;
}
