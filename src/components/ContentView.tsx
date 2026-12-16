import { ArrowLeft, ArrowRight, Check, Code2, Lightbulb, Lock, Sparkles } from 'lucide-react';
import { useEffect } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { allLessons, curriculum, lessonById } from '../data';
import { isLessonUnlocked, lessonCode, lessonCompletedCount, NEON_HEX, nextLesson, previousLesson } from '../lib/curriculum';
import { useCompletedSet, useProgressStore } from '../store/useProgressStore';
import { LANGUAGE_LABEL, LANGUAGES, type Lesson } from '../types/curriculum';
import { CodeSwitcher } from './CodeSwitcher';
import { Markdown } from './ui/Markdown';

function Sidebar({ current }: { current: string }) {
  const completed = useCompletedSet();
  return (
    <nav aria-label="Aulas" className="space-y-6">
      {curriculum.map((phase) => {
        const color = NEON_HEX[phase.neonColor];
        return (
          <div key={phase.id}>
            <p className="flex items-center gap-2 px-2 font-mono text-[11px] tracking-wider uppercase" style={{ color }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
              Fase {phase.levelNumber}
            </p>
            <p className="mt-1 px-2 text-[13px] font-medium text-ink">{phase.title}</p>
            <ul className="mt-2 space-y-0.5 border-l border-line pl-2">
              {phase.lessons.map((lesson) => {
                const active = lesson.id === current;
                const unlocked = isLessonUnlocked(lesson.id, completed);
                const done = lessonCompletedCount(lesson, completed);
                return (
                  <li key={lesson.id}>
                    <Link
                      to={`/conteudos/${lesson.id}`}
                      aria-current={active ? 'page' : undefined}
                      className={`relative flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                        active ? 'bg-surface-2 text-ink' : 'text-mute hover:bg-surface/80 hover:text-ink'
                      }`}
                    >
                      {active && <span className="absolute top-2 bottom-2 -left-[9px] w-0.5 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />}
                      <span className="font-mono text-[11px] text-faint">{lessonCode(lesson)}</span>
                      <span className="min-w-0 flex-1 truncate">{lesson.title}</span>
                      {done === 3 ? (
                        <Check size={13} className="shrink-0 text-ok" aria-label="Aula concluída" />
                      ) : !unlocked ? (
                        <Lock size={12} className="shrink-0 text-faint" aria-label="Exercícios bloqueados" />
                      ) : done > 0 ? (
                        <span className="font-mono text-[10.5px] text-sky">{done}/3</span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function LanguagePreference() {
  const preferred = useProgressStore((s) => s.preferredLanguage);
  const setPreferred = useProgressStore((s) => s.setPreferredLanguage);
  return (
    <div role="radiogroup" aria-label="Linguagem preferida dos exemplos" className="flex rounded-lg border border-line bg-surface p-0.5">
      {LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          role="radio"
          aria-checked={lang === preferred}
          onClick={() => setPreferred(lang)}
          className={`rounded-md px-2.5 py-1 font-mono text-xs transition-colors ${lang === preferred ? 'bg-sky/12 text-sky ring-1 ring-sky/35' : 'text-mute hover:text-ink'}`}
        >
          {LANGUAGE_LABEL[lang]}
        </button>
      ))}
    </div>
  );
}

function LessonArticle({ lesson }: { lesson: Lesson }) {
  const completed = useCompletedSet();
  const navigate = useNavigate();
  const phase = curriculum.find((p) => p.id === lesson.phaseId)!;
  const color = NEON_HEX[phase.neonColor];
  const unlocked = isLessonUnlocked(lesson.id, completed);
  const done = lessonCompletedCount(lesson, completed);
  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);
  const firstPending = lesson.exercises.find((e) => !completed.has(e.id)) ?? lesson.exercises[0];

  return (
    <article className="min-w-0">
      <header className="border-b border-line pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-xs tracking-wider uppercase" style={{ color }}>
            Fase {phase.levelNumber} · Aula {lessonCode(lesson)}
          </p>
          <LanguagePreference />
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">{lesson.title}</h1>
        <p className="mt-2 text-[15px] text-mute">{lesson.summary}</p>
        {!unlocked && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-mute">
            <Lock size={13} /> Você pode ler à vontade. Os exercícios desta aula abrem quando a aula {prev ? lessonCode(prev) : 'anterior'} estiver completa.
          </p>
        )}
      </header>

      <div className="mt-8">
        <Markdown source={lesson.content.introduction} className="text-[15.5px]" />
      </div>

      {lesson.content.sections.map((section, i) => (
        <section key={section.heading} className="mt-12" aria-labelledby={`sec-${i}`}>
          <h2 id={`sec-${i}`} className="flex items-baseline gap-3 text-xl font-semibold tracking-tight text-ink">
            <span className="font-mono text-sm" style={{ color }}>
              {String(i + 1).padStart(2, '0')}
            </span>
            {section.heading}
          </h2>
          <div className="mt-4">
            <Markdown source={section.explanation} />
          </div>

          {section.diagramSvg && (
            <figure className="diagram my-6 overflow-x-auto rounded-xl border border-line bg-surface p-4">
              {/* SVG estático escrito no próprio currículo (src/data/diagrams.ts), sem entrada do usuário. */}
              <div className="min-w-[520px]" dangerouslySetInnerHTML={{ __html: section.diagramSvg }} />
            </figure>
          )}

          <aside className="my-6 rounded-xl border border-l-2 border-line bg-surface/70 p-4" style={{ borderLeftColor: color }}>
            <p className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase" style={{ color }}>
              <Lightbulb size={14} /> No mundo real
            </p>
            <div className="mt-2">
              <Markdown source={section.realWorldExample} className="text-[14px]" />
            </div>
          </aside>

          {section.codeExample && <CodeSwitcher code={section.codeExample} title={section.heading} />}
        </section>
      ))}

      <section className="mt-12 rounded-2xl border border-line bg-surface p-6" aria-labelledby="takeaways">
        <h2 id="takeaways" className="flex items-center gap-2 text-base font-semibold text-ink">
          <Sparkles size={17} style={{ color }} /> Para levar desta aula
        </h2>
        <ul className="prose-gc mt-4">
          {lesson.content.keyTakeaways.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <footer className="mt-10 space-y-8 pb-16">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center" style={{ borderColor: `${color}55`, background: `${color}0D` }}>
          <div>
            <p className="text-sm font-semibold text-ink">Hora de praticar</p>
            <p className="mt-1 text-[13px] text-mute">
              {unlocked ? '3 exercícios com testes ocultos, baseados em situações reais.' : 'Disponível quando a aula anterior estiver completa.'}
            </p>
          </div>
          <button
            type="button"
            disabled={!unlocked}
            onClick={() => navigate(`/exercicios/${firstPending.id}`)}
            title={unlocked ? undefined : 'Conclua os 3 exercícios da aula anterior para desbloquear'}
            className="flex shrink-0 items-center gap-2 rounded-lg bg-cyan px-4 py-2.5 text-sm font-semibold text-canvas transition-[background-color,box-shadow] hover:bg-cyan-hover hover:shadow-glow disabled:cursor-not-allowed disabled:bg-surface-3 disabled:text-faint disabled:shadow-none"
          >
            {unlocked ? <Code2 size={16} /> : <Lock size={15} />} Praticar Exercícios desta Aula ({done}/3)
          </button>
        </div>

        <nav aria-label="Navegação entre aulas" className="flex justify-between gap-4">
          {prev ? (
            <Link to={`/conteudos/${prev.id}`} className="group flex items-center gap-3 rounded-xl px-1 py-1 text-left">
              <ArrowLeft size={16} className="text-faint transition-transform group-hover:-translate-x-0.5 group-hover:text-ink" />
              <span>
                <span className="block font-mono text-[11px] text-faint">Aula {lessonCode(prev)}</span>
                <span className="block text-sm text-mute group-hover:text-ink">{prev.title}</span>
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link to={`/conteudos/${next.id}`} className="group flex items-center gap-3 rounded-xl px-1 py-1 text-right">
              <span>
                <span className="block font-mono text-[11px] text-faint">Aula {lessonCode(next)}</span>
                <span className="block text-sm text-mute group-hover:text-ink">{next.title}</span>
              </span>
              <ArrowRight size={16} className="text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
            </Link>
          )}
        </nav>
      </footer>
    </article>
  );
}

export default function ContentView() {
  const { lessonId } = useParams();
  const completed = useCompletedSet();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [lessonId]);

  if (!lessonId) {
    const target = allLessons.find((l) => isLessonUnlocked(l.id, completed) && lessonCompletedCount(l, completed) < 3) ?? allLessons[0];
    return <Navigate to={`/conteudos/${target.id}`} replace />;
  }

  const lesson = lessonById.get(lessonId);
  if (!lesson) return <Navigate to="/conteudos" replace />;

  return (
    <div className="mx-auto grid max-w-[1400px] gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:py-12">
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-2">
          <Sidebar current={lesson.id} />
        </div>
      </aside>

      <div className="min-w-0">
        <label className="mb-6 block lg:hidden">
          <span className="sr-only">Escolher aula</span>
          <select
            value={lesson.id}
            onChange={(e) => navigate(`/conteudos/${e.target.value}`)}
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
          >
            {allLessons.map((l) => (
              <option key={l.id} value={l.id}>
                Aula {lessonCode(l)} · {l.title}
              </option>
            ))}
          </select>
        </label>
        <div className="max-w-3xl">
          <LessonArticle key={lesson.id} lesson={lesson} />
        </div>
      </div>
    </div>
  );
}
