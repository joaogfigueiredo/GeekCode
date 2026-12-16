import { ArrowRight, BookOpen, Check, Code2, Lock, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { allExercises, allLessons, curriculum } from '../data';
import { isLessonUnlocked, lessonCode, lessonCompletedCount, NEON_HEX, previousLesson } from '../lib/curriculum';
import { useCompletedSet, useProgressStore } from '../store/useProgressStore';
import type { Lesson, Phase } from '../types/curriculum';
import { ProgressBar } from './ui/primitives';

function nextStep(completed: ReadonlySet<string>) {
  for (const lesson of allLessons) {
    if (!isLessonUnlocked(lesson.id, completed)) break;
    const pending = lesson.exercises.find((e) => !completed.has(e.id));
    if (pending) return { lesson, exercise: pending };
  }
  return null;
}

function ExercisePills({ lesson, completed, attempts, color }: { lesson: Lesson; completed: ReadonlySet<string>; attempts: Record<string, number>; color: string }) {
  return (
    <ol className="flex gap-1.5" aria-label="Status dos exercícios">
      {lesson.exercises.map((ex) => {
        const done = completed.has(ex.id);
        const tried = !done && (attempts[ex.id] ?? 0) > 0;
        return (
          <li
            key={ex.id}
            title={`${ex.title}: ${done ? 'concluído' : tried ? `${attempts[ex.id]} tentativa(s)` : 'pendente'}`}
            className={`flex h-6 min-w-6 items-center justify-center gap-1 rounded-md border px-1.5 font-mono text-[11px] ${
              done ? 'border-ok/40 bg-ok/10 text-ok' : tried ? 'border-sky/40 bg-sky/10 text-sky' : 'border-line bg-surface-2 text-faint'
            }`}
            style={done ? { boxShadow: `0 0 8px ${color}33` } : undefined}
          >
            {done ? <Check size={12} strokeWidth={3} /> : ex.order}
          </li>
        );
      })}
    </ol>
  );
}

function LessonCard({
  lesson,
  phase,
  selected,
  onSelect,
}: {
  lesson: Lesson;
  phase: Phase;
  selected: boolean;
  onSelect: () => void;
}) {
  const completed = useCompletedSet();
  const attempts = useProgressStore((s) => s.failedAttempts);
  const navigate = useNavigate();
  const color = NEON_HEX[phase.neonColor];
  const unlocked = isLessonUnlocked(lesson.id, completed);
  const done = lessonCompletedCount(lesson, completed);
  const complete = done === lesson.exercises.length;
  const prev = previousLesson(lesson.id);
  const firstPending = lesson.exercises.find((e) => !completed.has(e.id)) ?? lesson.exercises[0];

  if (!unlocked) {
    return (
      <div className="group relative h-full">
        <button
          type="button"
          aria-disabled="true"
          aria-describedby={`lock-${lesson.id}`}
          className="flex h-full w-full cursor-not-allowed flex-col rounded-2xl border border-dashed border-line bg-surface/40 p-5 text-left opacity-55"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-faint">Aula {lessonCode(lesson)}</span>
            <Lock size={15} className="text-faint" />
          </div>
          <h3 className="mt-3 text-[15px] font-semibold text-mute">{lesson.title}</h3>
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-faint">{lesson.summary}</p>
          <div className="mt-auto pt-4">
            <ExercisePills lesson={lesson} completed={completed} attempts={attempts} color={color} />
          </div>
        </button>
        <div
          id={`lock-${lesson.id}`}
          role="tooltip"
          className="pointer-events-none absolute -top-2 left-1/2 z-20 w-64 -translate-x-1/2 -translate-y-full rounded-lg border border-line-strong bg-surface-2 px-3 py-2 text-center text-xs leading-snug text-ink opacity-0 shadow-xl transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
        >
          Conclua os 3 exercícios da aula anterior para desbloquear
          {prev && <span className="mt-0.5 block font-mono text-[10.5px] text-faint">Aula {lessonCode(prev)} · {prev.title}</span>}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex h-full flex-col rounded-2xl border bg-surface p-5 transition-[border-color,box-shadow] duration-200 ${
        selected ? 'border-transparent' : 'border-line hover:border-line-strong'
      }`}
      style={selected ? { boxShadow: `0 0 0 1px ${color}AA, 0 0 22px ${color}26` } : complete ? { borderColor: `${color}55` } : undefined}
    >
      <button type="button" onClick={onSelect} aria-expanded={selected} className="flex flex-1 flex-col rounded-xl text-left">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs" style={{ color }}>
            Aula {lessonCode(lesson)}
          </span>
          {complete ? (
            <span className="flex items-center gap-1 font-mono text-[11px] text-ok">
              <Check size={13} strokeWidth={3} /> concluída
            </span>
          ) : (
            <span className="font-mono text-[11px] text-mute tabular-nums">{done}/3</span>
          )}
        </div>
        <h3 className="mt-3 text-[15px] font-semibold text-ink">{lesson.title}</h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-mute">{lesson.summary}</p>
        <div className="mt-auto pt-4">
          <ExercisePills lesson={lesson} completed={completed} attempts={attempts} color={color} />
        </div>
      </button>

      {selected && (
        <div className="mt-4 grid animate-rise gap-2 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => navigate(`/conteudos/${lesson.id}`)}
            className="flex items-center gap-2.5 rounded-lg border border-line-strong px-3 py-2.5 text-sm text-ink transition-colors hover:border-sky/60 hover:text-sky"
          >
            <BookOpen size={16} /> Estudar Conteúdo da Aula
          </button>
          <button
            type="button"
            onClick={() => navigate(`/exercicios/${firstPending.id}`)}
            className="flex items-center gap-2.5 rounded-lg bg-cyan px-3 py-2.5 text-sm font-semibold text-canvas transition-[background-color,box-shadow] hover:bg-cyan-hover hover:shadow-glow"
          >
            <Code2 size={16} /> Resolver Exercícios ({done}/3)
          </button>
        </div>
      )}
    </div>
  );
}

/** Conector entre aulas: acende com a cor da fase quando a aula anterior está completa. */
function Connector({ lit, color }: { lit: boolean; color: string }) {
  return (
    <div aria-hidden="true" className="hidden items-center lg:flex">
      <div className="relative h-0.5 w-8 rounded-full bg-line">
        <div
          className="absolute inset-0 origin-left rounded-full transition-transform duration-700 ease-out"
          style={{ background: color, boxShadow: `0 0 10px ${color}`, transform: `scaleX(${lit ? 1 : 0})` }}
        />
      </div>
    </div>
  );
}

function PhaseSection({ phase, selectedLesson, onSelect }: { phase: Phase; selectedLesson: string | null; onSelect: (id: string) => void }) {
  const completed = useCompletedSet();
  const color = NEON_HEX[phase.neonColor];
  const total = phase.lessons.reduce((sum, l) => sum + l.exercises.length, 0);
  const done = phase.lessons.reduce((sum, l) => sum + lessonCompletedCount(l, completed), 0);
  const firstUnlocked = isLessonUnlocked(phase.lessons[0].id, completed);

  return (
    <section aria-labelledby={`phase-${phase.id}`} className="relative grid gap-6 lg:grid-cols-[17rem_1fr] lg:gap-10">
      <div className={firstUnlocked ? '' : 'opacity-60'}>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
          <span className="font-mono text-xs tracking-wider uppercase" style={{ color }}>
            Fase {phase.levelNumber}
          </span>
        </div>
        <h2 id={`phase-${phase.id}`} className="mt-2 text-xl font-semibold tracking-tight text-ink">
          {phase.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-mute">{phase.subtitle}</p>
        <div className="mt-4 flex items-center justify-between font-mono text-xs">
          <span className="text-mute">Progresso</span>
          <span className="text-ink tabular-nums">
            {done}/{total} exercícios
          </span>
        </div>
        <div className="mt-2">
          <ProgressBar value={done} max={total} color={color} label={`Progresso da fase ${phase.levelNumber}`} />
        </div>
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:gap-0">
        {phase.lessons.map((lesson, i) => {
          const card = (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              phase={phase}
              selected={selectedLesson === lesson.id}
              onSelect={() => onSelect(lesson.id)}
            />
          );
          if (i === 0) return card;
          const prevComplete = lessonCompletedCount(phase.lessons[i - 1], completed) === phase.lessons[i - 1].exercises.length;
          return [<Connector key={`c-${lesson.id}`} lit={prevComplete} color={color} />, card];
        })}
      </div>
    </section>
  );
}

export function RoadmapView() {
  const completed = useCompletedSet();
  const [selected, setSelected] = useState<string | null>(null);
  const step = nextStep(completed);
  const doneCount = completed.size;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:py-14">
      <header className="mb-12 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-wider text-cyan uppercase">Roadmap de engenharia</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-[2.1rem]">Do código limpo aos sistemas distribuídos</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-mute">
            4 fases, 12 aulas e 36 exercícios com testes reais em Python, JavaScript e PHP. Cada aula libera a próxima quando os seus 3 exercícios passam.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="font-mono text-sm">
            <span className="text-2xl font-semibold text-ink tabular-nums">{doneCount}</span>
            <span className="text-mute">/{allExercises.length} exercícios</span>
          </div>
          {step ? (
            <Link
              to={`/exercicios/${step.exercise.id}`}
              className="group flex items-center gap-3 rounded-xl border border-cyan/40 bg-cyan/8 py-2.5 pr-3.5 pl-4 transition-[box-shadow,border-color] hover:border-cyan hover:shadow-glow"
            >
              <span className="text-left leading-tight">
                <span className="block text-[11px] text-mute">{doneCount === 0 ? 'Comece por aqui' : 'Continuar de onde parou'}</span>
                <span className="block text-sm font-medium text-ink">{step.exercise.title}</span>
              </span>
              <ArrowRight size={18} className="text-cyan transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <span className="flex items-center gap-2 rounded-xl border border-ok/40 bg-ok/10 px-4 py-3 text-sm text-ok">
              <Trophy size={18} /> Trilha completa. Parabéns!
            </span>
          )}
        </div>
      </header>

      <div className="space-y-14">
        {curriculum.map((phase) => (
          <PhaseSection key={phase.id} phase={phase} selectedLesson={selected} onSelect={(id) => setSelected((cur) => (cur === id ? null : id))} />
        ))}
      </div>
    </div>
  );
}
