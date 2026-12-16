import { Download, Ellipsis, ListChecks, Map as MapIcon, BookOpen, RotateCcw, Upload } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import { allExercises } from '../data';
import { knownExerciseIds } from '../lib/curriculum';
import { localDateKey, longDate, weekdayInitial } from '../lib/dates';
import { buildBackup, readBackupFile } from '../lib/storage';
import { effectiveStreak, lastDays, useProgressStore } from '../store/useProgressStore';
import type { UserProgress } from '../types/curriculum';
import { ConfirmDialog, toast } from './ui/feedback';

/* ---------- Streak ---------- */

function StreakGlyph({ lit }: { lit: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true" className={lit ? 'drop-shadow-[0_0_6px_rgba(0,245,212,0.45)]' : 'opacity-50'}>
      <defs>
        <linearGradient id={`flame-${id}`} x1="0" y1="1" x2="0.4" y2="0">
          <stop offset="0" stopColor={lit ? '#FF2A85' : '#334155'} />
          <stop offset="1" stopColor={lit ? '#00F5D4' : '#64748B'} />
        </linearGradient>
      </defs>
      {/* Chama com um raio vazado: energia contínua */}
      <path
        d="M11 1.5c.6 3.4 2.9 5.2 4.8 7.3 2.1 2.3 3.7 4.6 3.7 8 0 4.7-3.8 7.7-8.5 7.7S2.5 21.5 2.5 16.8c0-3 1.4-5.2 3.2-7 .3 1.9 1.2 3.2 2.6 3.9C7.8 8.9 8.8 4.6 11 1.5Z"
        fill={`url(#flame-${id})`}
      />
      <path d="M12.2 11.2 8.6 17h2.6l-.9 4.6 3.9-6.2h-2.7l.7-4.2Z" fill="#07090E" opacity="0.85" />
    </svg>
  );
}

function StreakWidget() {
  const streak = useProgressStore((s) => s.streak);
  const today = localDateKey();
  const current = effectiveStreak(streak, today);
  const days = lastDays(streak, 7, today);
  const doneToday = streak.lastActiveDate === today;

  return (
    <div
      className="group relative flex items-center gap-3 rounded-xl border border-line bg-surface/70 py-1.5 pr-3 pl-2.5"
      title={doneToday ? 'Sequência garantida hoje.' : current > 0 ? 'Resolva um exercício hoje para manter a sequência.' : 'Resolva um exercício para começar uma sequência.'}
    >
      <StreakGlyph lit={current > 0} />
      <div className="leading-none">
        <p className="font-mono text-sm font-semibold text-ink tabular-nums">
          {current} <span className="font-sans text-xs font-normal text-mute">{current === 1 ? 'dia seguido' : 'dias seguidos'}</span>
        </p>
        <ol className="mt-1.5 flex gap-1" aria-label="Atividade nos últimos 7 dias">
          {days.map((d) => (
            <li key={d.date} className="flex flex-col items-center gap-0.5" title={`${longDate(d.date)}: ${d.active ? 'ativo' : 'sem atividade'}`}>
              <span
                className={`block h-1.5 w-3.5 rounded-full ${
                  d.active ? 'bg-linear-to-r from-err to-cyan shadow-[0_0_6px_rgba(0,245,212,0.5)]' : d.date === today ? 'bg-line-strong ring-1 ring-cyan/40' : 'bg-surface-3'
                }`}
              />
              <span className={`font-mono text-[8.5px] ${d.date === today ? 'text-cyan' : 'text-faint'}`}>{weekdayInitial(d.date)}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/* ---------- Menu de dados (backup) ---------- */

function DataMenu() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<UserProgress | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const replaceAll = useProgressStore((s) => s.replaceAll);
  const resetAll = useProgressStore((s) => s.resetAll);
  const completedNow = useProgressStore((s) => s.completedExercises.length);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const exportBackup = () => {
    const s = useProgressStore.getState();
    const text = buildBackup({
      completedExercises: s.completedExercises,
      failedAttempts: s.failedAttempts,
      savedCode: s.savedCode,
      preferredLanguage: s.preferredLanguage,
      streak: s.streak,
    });
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `geekcode-backup-${localDateKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setOpen(false);
    toast('ok', 'Backup exportado', `${s.completedExercises.length} exercícios concluídos e seus rascunhos foram salvos no arquivo.`);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const result = await readBackupFile(file, knownExerciseIds);
    if (fileRef.current) fileRef.current.value = '';
    if (!result.ok) {
      toast('err', 'Backup não importado', result.reason);
      return;
    }
    setPending(result.progress);
  };

  const item = 'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-mute hover:bg-surface-2 hover:text-ink';

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Dados e backup"
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-mute hover:border-line-strong hover:text-ink"
      >
        <Ellipsis size={18} />
      </button>
      {open && (
        <div role="menu" className="absolute top-11 right-0 z-40 w-64 animate-rise rounded-xl border border-line bg-surface p-1.5 shadow-2xl">
          <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium tracking-wider text-faint uppercase">Seus dados ficam neste navegador</p>
          <button role="menuitem" type="button" className={item} onClick={exportBackup}>
            <Download size={16} /> Exportar backup (.json)
          </button>
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={() => {
              setOpen(false);
              fileRef.current?.click();
            }}
          >
            <Upload size={16} /> Importar backup
          </button>
          <div className="my-1 h-px bg-line" />
          <button
            role="menuitem"
            type="button"
            className={`${item} hover:text-err`}
            onClick={() => {
              setOpen(false);
              setConfirmReset(true);
            }}
          >
            <RotateCcw size={16} /> Zerar progresso
          </button>
        </div>
      )}
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

      <ConfirmDialog
        open={pending !== null}
        title="Substituir o progresso atual?"
        confirmLabel="Importar backup"
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return;
          replaceAll(pending);
          toast('ok', 'Backup importado', `${pending.completedExercises.length} de ${allExercises.length} exercícios concluídos.`);
        }}
      >
        Hoje você tem <strong className="text-ink">{completedNow}</strong> exercícios concluídos. O backup tem{' '}
        <strong className="text-ink">{pending?.completedExercises.length ?? 0}</strong>, além de rascunhos, tentativas e a sequência de dias. O progresso atual
        será trocado pelo do arquivo.
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmReset}
        title="Zerar todo o progresso?"
        confirmLabel="Zerar progresso"
        tone="danger"
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetAll();
          toast('info', 'Progresso zerado', 'As aulas voltaram ao início. Exporte um backup antes da próxima vez, se quiser guardar.');
        }}
      >
        Exercícios concluídos, tentativas, rascunhos e a sequência de dias serão apagados deste navegador. Não dá para desfazer, a menos que você tenha um
        backup exportado.
      </ConfirmDialog>
    </div>
  );
}

/* ---------- Barra superior ---------- */

const LINKS = [
  { to: '/roadmap', label: 'Roadmap', icon: MapIcon },
  { to: '/exercicios', label: 'Exercícios', icon: ListChecks },
  { to: '/conteudos', label: 'Conteúdos', icon: BookOpen },
];

export function Navbar() {
  const completed = useProgressStore((s) => s.completedExercises.length);
  const saveError = useProgressStore((s) => s.saveError);

  useEffect(() => {
    if (saveError) toast('err', 'Progresso não salvo', saveError);
  }, [saveError]);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-6 px-4 sm:px-6">
        <NavLink to="/roadmap" className="flex items-center gap-2.5 rounded-lg" aria-label="GeekCode, ir para o roadmap">
          <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
            <defs>
              <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#00F5D4" />
                <stop offset="1" stopColor="#FF2A85" />
              </linearGradient>
            </defs>
            <rect x="1" y="1" width="30" height="30" rx="8" fill="#0E131F" stroke="#1E293B" />
            <path d="M12 10 6 16l6 6M20 10l6 6-6 6" fill="none" stroke="url(#brand)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[15px] font-semibold tracking-tight">
            Geek<span className="text-cyan">Code</span>
          </span>
        </NavLink>

        <nav className="flex items-center gap-1" aria-label="Principal">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive ? 'text-ink after:absolute after:inset-x-3 after:-bottom-[13px] after:h-0.5 after:rounded-full after:bg-cyan after:shadow-glow' : 'text-mute hover:text-ink'
                }`
              }
            >
              <Icon size={16} />
              <span className="hidden md:inline">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden font-mono text-xs text-mute lg:inline" title="Exercícios concluídos">
            <span className="text-ink">{completed}</span>/{allExercises.length} resolvidos
          </span>
          <StreakWidget />
          <DataMenu />
        </div>
      </div>
    </header>
  );
}
