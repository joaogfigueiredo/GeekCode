import { ArrowRight, Lock, Search, X } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { curriculum } from '../data';
import { isLessonUnlocked, lessonCode, lessonCompletedCount, NEON_HEX } from '../lib/curriculum';
import { useCompletedSet, useProgressStore } from '../store/useProgressStore';
import type { Exercise } from '../types/curriculum';
import { DifficultyBadge, StatusIcon, type ExerciseStatus } from './ui/primitives';

type Filter = 'todos' | 'pendentes' | 'concluidos';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'pendentes', label: 'Pendentes' },
  { id: 'concluidos', label: 'Concluídos' },
];

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

function ExerciseRow({ exercise, status, attempts }: { exercise: Exercise; status: ExerciseStatus; attempts: number }) {
  const locked = status === 'locked';
  return (
    <li className={`group flex items-center gap-4 px-4 py-3.5 transition-colors sm:px-5 ${locked ? '' : 'hover:bg-surface-2/60'}`}>
      <StatusIcon status={status} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {locked ? (
            <span className="truncate text-sm font-medium text-faint">{exercise.title}</span>
          ) : (
            <Link to={`/exercicios/${exercise.id}`} className="truncate text-sm font-medium text-ink hover:text-cyan">
              {exercise.title}
            </Link>
          )}
          <DifficultyBadge difficulty={exercise.difficulty} />
        </div>
      </div>
      <span
        className={`hidden w-28 text-right font-mono text-xs tabular-nums sm:block ${status === 'done' ? 'text-ok' : attempts > 0 ? 'text-sky' : 'text-faint'}`}
        title="Submissões que não passaram"
      >
        {status === 'done' ? 'resolvido' : attempts > 0 ? `${attempts} ${attempts === 1 ? 'tentativa' : 'tentativas'}` : '—'}
      </span>
      {locked ? (
        <span
          className="flex w-[6.5rem] items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-faint"
          title="Conclua os 3 exercícios da aula anterior para desbloquear"
        >
          <Lock size={13} /> Bloqueado
        </span>
      ) : (
        <Link
          to={`/exercicios/${exercise.id}`}
          className={`flex w-[6.5rem] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-[background-color,box-shadow] ${
            status === 'done' ? 'border border-line-strong text-mute hover:border-ok/50 hover:text-ok' : 'bg-cyan text-canvas hover:bg-cyan-hover hover:shadow-glow'
          }`}
        >
          {status === 'done' ? 'Revisar' : 'Resolver'} <ArrowRight size={13} />
        </Link>
      )}
    </li>
  );
}

export function ExercisesView() {
  const [params, setParams] = useSearchParams();
  const filter = (FILTERS.some((f) => f.id === params.get('filtro')) ? params.get('filtro') : 'todos') as Filter;
  const phaseFilter = params.get('modulo') ?? 'todos';
  const query = params.get('q') ?? '';
  const completed = useCompletedSet();
  const attempts = useProgressStore((s) => s.failedAttempts);

  const update = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(params);
    if (value === fallback || value === '') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const groups = useMemo(() => {
    const q = normalize(query.trim());
    return curriculum
      .filter((phase) => phaseFilter === 'todos' || phase.id === phaseFilter)
      .map((phase) => ({
        phase,
        lessons: phase.lessons
          .map((lesson) => {
            const unlocked = isLessonUnlocked(lesson.id, completed);
            const exercises = lesson.exercises.filter((ex) => {
              const done = completed.has(ex.id);
              if (filter === 'pendentes' && done) return false;
              if (filter === 'concluidos' && !done) return false;
              if (!q) return true;
              return normalize(`${ex.title} ${lesson.title} ${ex.difficulty}`).includes(q);
            });
            return { lesson, unlocked, exercises };
          })
          .filter((group) => group.exercises.length > 0),
      }))
      .filter((group) => group.lessons.length > 0);
  }, [completed, filter, phaseFilter, query]);

  const shown = groups.reduce((sum, g) => sum + g.lessons.reduce((s, l) => s + l.exercises.length, 0), 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-12">
      <header>
        <p className="font-mono text-xs tracking-wider text-cyan uppercase">Banco de exercícios</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">Exercícios</h1>
        <p className="mt-2 text-[15px] text-mute">Cenários reais de engenharia, cada um com testes ocultos e soluções oficiais em três linguagens.</p>
      </header>

      <div className="sticky top-16 z-20 -mx-4 mt-8 flex flex-col gap-3 border-b border-line bg-canvas/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 md:flex-row md:items-center">
        <div role="radiogroup" aria-label="Filtrar por status" className="flex rounded-lg border border-line bg-surface p-0.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter === f.id}
              onClick={() => update('filtro', f.id, 'todos')}
              className={`rounded-md px-3 py-1.5 text-sm transition-colors ${filter === f.id ? 'bg-surface-3 text-ink' : 'text-mute hover:text-ink'}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <label className="relative">
          <span className="sr-only">Filtrar por módulo</span>
          <select
            value={phaseFilter}
            onChange={(e) => update('modulo', e.target.value, 'todos')}
            className="h-9 appearance-none rounded-lg border border-line bg-surface pr-8 pl-3 text-sm text-ink outline-none focus-visible:border-cyan"
          >
            <option value="todos">Todos os módulos</option>
            {curriculum.map((phase) => (
              <option key={phase.id} value={phase.id}>
                Fase {phase.levelNumber} · {phase.title}
              </option>
            ))}
          </select>
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[10px] text-faint">
            ▼
          </span>
        </label>

        <label className="relative flex-1">
          <span className="sr-only">Buscar exercício</span>
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => update('q', e.target.value, '')}
            placeholder="Buscar exercício ou aula"
            className="h-9 w-full rounded-lg border border-line bg-surface pr-8 pl-9 text-sm text-ink placeholder:text-faint outline-none focus-visible:border-cyan"
          />
          {query && (
            <button
              type="button"
              onClick={() => update('q', '', '')}
              aria-label="Limpar busca"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-faint hover:text-ink"
            >
              <X size={14} />
            </button>
          )}
        </label>
        <span className="font-mono text-xs text-faint tabular-nums md:ml-1">{shown} exibidos</span>
      </div>

      {groups.length === 0 ? (
        <div className="mt-16 text-center">
          <p className="text-ink">Nenhum exercício com esses filtros.</p>
          <p className="mt-1 text-sm text-mute">
            {filter === 'concluidos' ? 'Quando um exercício passar em todos os testes, ele aparece aqui.' : 'Tente outra busca ou volte para "Todos".'}
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {groups.map(({ phase, lessons }) => {
            const color = NEON_HEX[phase.neonColor];
            return (
              <section key={phase.id} aria-labelledby={`grp-${phase.id}`}>
                <h2 id={`grp-${phase.id}`} className="flex items-center gap-2.5 text-sm font-semibold text-ink">
                  <span className="h-2 w-2 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
                  <span className="font-mono text-xs tracking-wider uppercase" style={{ color }}>
                    Fase {phase.levelNumber}
                  </span>
                  {phase.title}
                </h2>
                <div className="mt-4 space-y-4">
                  {lessons.map(({ lesson, unlocked, exercises }) => (
                    <div key={lesson.id} className="overflow-hidden rounded-xl border border-line bg-surface">
                      <div className="flex items-center justify-between border-b border-line bg-surface-2/50 px-4 py-2.5 sm:px-5">
                        <Link to={`/conteudos/${lesson.id}`} className="text-[13px] text-mute hover:text-ink">
                          <span className="font-mono text-xs" style={{ color }}>
                            Aula {lessonCode(lesson)}
                          </span>{' '}
                          · {lesson.title}
                        </Link>
                        <span className="font-mono text-xs text-faint tabular-nums">
                          {unlocked ? `${lessonCompletedCount(lesson, completed)}/3` : <Lock size={13} aria-label="Aula bloqueada" />}
                        </span>
                      </div>
                      <ul className="divide-y divide-line">
                        {exercises.map((ex) => {
                          const status: ExerciseStatus = !unlocked
                            ? 'locked'
                            : completed.has(ex.id)
                              ? 'done'
                              : (attempts[ex.id] ?? 0) > 0
                                ? 'attempted'
                                : 'todo';
                          return <ExerciseRow key={ex.id} exercise={ex} status={status} attempts={attempts[ex.id] ?? 0} />;
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
