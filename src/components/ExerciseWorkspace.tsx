import Editor, { type OnMount } from '@monaco-editor/react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Send,
  Terminal,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { Link, useNavigate, useParams } from 'react-router';
import { exerciseById, lessonById, phaseById } from '../data';
import { isLessonUnlocked, lessonCode, MAX_ATTEMPTS_BEFORE_HELP, NEON_HEX, nextLesson, previousLesson } from '../lib/curriculum';
import { executeCode, ExecutorError, fetchRuntimeStatus, type RuntimeStatus } from '../lib/executor';
import { MONACO_LANGUAGE, THEME } from '../lib/monaco';
import { useCompletedSet, useProgressStore } from '../store/useProgressStore';
import { LANGUAGE_LABEL, LANGUAGES, type Exercise, type ExecutionResult, type Language, type Lesson, type RunMode } from '../types/curriculum';
import { CodeSwitcher, ColoredCode } from './CodeSwitcher';
import { ConfirmDialog, toast } from './ui/feedback';
import { Markdown } from './ui/Markdown';
import { DifficultyBadge, Kbd, StatusIcon } from './ui/primitives';

/* ------------------------------------------------------------------ */
/* Painel esquerdo: enunciado e soluções                               */
/* ------------------------------------------------------------------ */

function AttemptsMeter({ attempts, solved }: { attempts: number; solved: boolean }) {
  const shown = Math.min(attempts, MAX_ATTEMPTS_BEFORE_HELP);
  return (
    <div className="flex items-center gap-2.5" title="Submissões que não passaram em todos os testes">
      <span className="font-mono text-xs text-mute">
        Tentativas: <span className={solved ? 'text-ok' : attempts >= MAX_ATTEMPTS_BEFORE_HELP ? 'text-err' : 'text-ink'}>{attempts}</span>/{MAX_ATTEMPTS_BEFORE_HELP}
      </span>
      <span className="flex gap-1" aria-hidden="true">
        {Array.from({ length: MAX_ATTEMPTS_BEFORE_HELP }, (_, i) => (
          <span key={i} className={`h-1.5 w-3 rounded-full ${i < shown ? (solved ? 'bg-ok/60' : 'bg-err') : 'bg-surface-3'}`} />
        ))}
      </span>
    </div>
  );
}

function Statement({ exercise, lesson, language, attempts, solved }: { exercise: Exercise; lesson: Lesson; language: Language; attempts: number; solved: boolean }) {
  const showHelp = !solved && attempts >= MAX_ATTEMPTS_BEFORE_HELP;
  return (
    <div className="space-y-7 px-5 py-6 sm:px-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <DifficultyBadge difficulty={exercise.difficulty} />
          {solved && (
            <span className="inline-flex items-center gap-1 rounded-md border border-ok/35 bg-ok/10 px-1.5 py-0.5 font-mono text-[11px] text-ok">
              <CheckCircle2 size={12} /> Accepted
            </span>
          )}
        </div>
        <h1 className="mt-3 text-xl font-semibold tracking-tight text-ink">{exercise.title}</h1>
        <div className="mt-3">
          <AttemptsMeter attempts={attempts} solved={solved} />
        </div>
      </div>

      {showHelp && (
        <section className="animate-rise rounded-xl border border-warn/35 bg-warn/[0.06] p-4" aria-labelledby="help-title">
          <h2 id="help-title" className="flex items-center gap-2 text-sm font-semibold text-warn">
            <Lightbulb size={16} /> Travou? Veja a solução oficial em {LANGUAGE_LABEL[language]}
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-mute">
            Foram {attempts} submissões sem passar. Estude a solução, entenda cada passo e depois reescreva do seu jeito: o exercício só conta como concluído
            quando o seu código passar.
          </p>
          <div className="mt-3 max-h-80 overflow-auto rounded-lg border border-line bg-[#0B0F19] p-3">
            <ColoredCode code={exercise.officialSolutions[language]} language={language} />
          </div>
          <div className="mt-3">
            <Markdown source={exercise.solutionExplanation} />
          </div>
          <Link
            to={`/conteudos/${lesson.id}`}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-line-strong px-3 py-2 text-sm text-ink hover:border-sky/60 hover:text-sky"
          >
            <BookOpen size={15} /> Ir para o Conteúdo desta Aula
          </Link>
        </section>
      )}

      <Markdown source={exercise.description} />

      <section aria-labelledby="examples-title">
        <h2 id="examples-title" className="text-sm font-semibold text-ink">
          Exemplos
        </h2>
        <div className="mt-3 space-y-3">
          {exercise.examples.map((ex, i) => (
            <div key={i} className="rounded-xl border border-line bg-surface-2/60 p-4">
              <p className="font-mono text-[11px] tracking-wider text-faint uppercase">Exemplo {i + 1}</p>
              <dl className="mt-2 space-y-2 font-mono text-[12.5px] leading-relaxed">
                <div>
                  <dt className="text-mute">Entrada</dt>
                  <dd className="mt-0.5 break-words whitespace-pre-wrap text-ink">{ex.input}</dd>
                </div>
                <div>
                  <dt className="text-mute">Saída</dt>
                  <dd className="mt-0.5 break-words whitespace-pre-wrap text-cyan">{ex.output}</dd>
                </div>
                {ex.explanation && (
                  <div>
                    <dt className="text-mute">Explicação</dt>
                    <dd className="mt-0.5 font-sans text-[13px] text-mute">{ex.explanation}</dd>
                  </div>
                )}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="constraints-title" className="rounded-xl border border-line bg-surface p-4">
        <h2 id="constraints-title" className="text-sm font-semibold text-ink">
          Restrições
        </h2>
        <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2 py-1 text-mute">
            <Clock size={13} className="text-sky" /> Tempo: <span className="text-ink">{exercise.timeLimitMs} ms</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2 py-1 text-mute">
            <Cpu size={13} className="text-sky" /> Memória: <span className="text-ink">{exercise.memoryLimitMb} MB</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2 py-1 text-mute">
            <EyeOff size={13} className="text-sky" /> <span className="text-ink">{exercise.hiddenTestCount}</span> testes ocultos
          </span>
        </div>
        {exercise.constraints.length > 0 && (
          <ul className="prose-gc mt-3 text-[13px]">
            {exercise.constraints.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Solutions({ exercise, solved }: { exercise: Exercise; solved: boolean }) {
  if (!solved) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 py-16 text-center">
        <Lock size={22} className="text-faint" />
        <p className="mt-3 text-sm font-medium text-ink">Soluções bloqueadas</p>
        <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-mute">
          Passe em todos os testes com um Submit para comparar o seu código com as soluções oficiais em Python, JavaScript e PHP.
        </p>
      </div>
    );
  }
  return (
    <div className="px-5 py-6 sm:px-6">
      <h2 className="text-base font-semibold text-ink">Soluções oficiais</h2>
      <p className="mt-1 text-[13px] text-mute">A mesma ideia escrita de forma idiomática em cada linguagem.</p>
      <CodeSwitcher code={exercise.officialSolutions} title={exercise.title} />
      <h3 className="mt-6 text-sm font-semibold text-ink">Por que funciona</h3>
      <div className="mt-2">
        <Markdown source={exercise.solutionExplanation} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Console de execução                                                 */
/* ------------------------------------------------------------------ */

type RunState =
  | { kind: 'idle' }
  | { kind: 'running'; mode: RunMode; language: Language }
  | { kind: 'done'; mode: RunMode; language: Language; result: ExecutionResult }
  | { kind: 'error'; message: string };

function VerdictBanner({ mode, result }: { mode: RunMode; result: ExecutionResult }) {
  const ok = result.verdict === 'Accepted';
  const label = mode === 'submit' ? 'testes ocultos aprovados' : 'exemplos visíveis aprovados';
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <span className={`flex items-center gap-2 text-lg font-semibold ${ok ? 'text-ok' : 'text-err'}`}>
        {ok ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
        {mode === 'run' && ok ? 'Exemplos passaram' : result.verdict}
      </span>
      {result.totalTests > 0 && (
        <span className="font-mono text-xs text-mute">
          <span className={ok ? 'text-ok' : 'text-ink'}>
            {result.passedTests}/{result.totalTests}
          </span>{' '}
          {label}
        </span>
      )}
      <span className="flex items-center gap-1.5 font-mono text-xs text-mute">
        <Clock size={12} /> {result.executionTimeMs} ms
      </span>
      {result.memoryMb !== null && (
        <span className="flex items-center gap-1.5 font-mono text-xs text-mute">
          <Cpu size={12} /> {result.memoryMb} MB
        </span>
      )}
      <span className="ml-auto rounded-md border border-line px-1.5 py-0.5 font-mono text-[10.5px] text-faint" title="Onde o código rodou">
        {result.engine === 'local-runner' ? 'executor local' : 'navegador · Web Worker'}
      </span>
    </div>
  );
}

function ResultList({ result }: { result: ExecutionResult }) {
  if (result.results.length === 0) return null;
  return (
    <ul className="mt-4 space-y-1.5">
      {result.results.map((t, i) => {
        const detail = !t.passed && (t.error || t.expected !== undefined || t.actual !== undefined);
        return (
          <li key={i} className={`rounded-lg border ${t.passed ? 'border-transparent' : 'border-err/25 bg-err/[0.05]'}`}>
            <div className="flex items-center gap-2.5 px-2.5 py-1.5 text-[13px]">
              {t.passed ? <CheckCircle2 size={15} className="shrink-0 text-ok" /> : <XCircle size={15} className="shrink-0 text-err" />}
              <span className={t.passed ? 'text-mute' : 'text-ink'}>{t.name}</span>
              {t.hidden && <span className="font-mono text-[10.5px] text-faint">oculto</span>}
            </div>
            {detail && (
              <div className="space-y-1.5 border-t border-err/15 px-3 py-2.5 font-mono text-[12px] leading-relaxed">
                {t.error && <p className="break-words whitespace-pre-wrap text-err">{t.error}</p>}
                {t.expected !== undefined && (
                  <p className="break-words whitespace-pre-wrap">
                    <span className="text-faint">esperado </span>
                    <span className="text-ok">{t.expected}</span>
                  </p>
                )}
                {t.actual !== undefined && (
                  <p className="break-words whitespace-pre-wrap">
                    <span className="text-faint">obtido&nbsp;&nbsp; </span>
                    <span className="text-err">{t.actual}</span>
                  </p>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function ConsoleOutput({ state, runnerOffline }: { state: RunState; runnerOffline: boolean }) {
  if (state.kind === 'idle') {
    return (
      <div className="space-y-2 text-[13px] leading-relaxed text-mute">
        <p>
          <span className="text-ink">Run</span> executa só os exemplos visíveis. <span className="text-ink">Submit</span> roda todos os testes ocultos e conta
          como tentativa.
        </p>
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-faint">
          Atalhos: <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd> roda · <Kbd>Ctrl</Kbd>+<Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> envia
        </p>
        {runnerOffline && (
          <p className="flex items-start gap-2 rounded-lg border border-warn/30 bg-warn/[0.06] px-3 py-2 text-xs text-warn">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            Executor local desligado: JavaScript roda no navegador; Python e PHP precisam de "npm run dev".
          </p>
        )}
      </div>
    );
  }
  if (state.kind === 'running') {
    return (
      <p className="flex items-center gap-2.5 text-sm text-mute">
        <Loader2 size={16} className="animate-spin text-cyan" />
        {state.mode === 'submit' ? 'Rodando todos os testes' : 'Rodando os exemplos'} em {LANGUAGE_LABEL[state.language]}…
      </p>
    );
  }
  if (state.kind === 'error') {
    return (
      <p className="flex items-start gap-2 text-sm text-err">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {state.message}
      </p>
    );
  }

  const { result, mode } = state;
  if (result.verdict === 'Runtime Unavailable') {
    return (
      <div className="rounded-xl border border-err/30 bg-err/[0.05] p-4">
        <p className="flex items-center gap-2 font-semibold text-err">
          <AlertTriangle size={17} /> {LANGUAGE_LABEL[state.language]} indisponível
        </p>
        {result.diagnostic && (
          <>
            <p className="mt-2 text-[13px] leading-relaxed text-mute">{result.diagnostic.installHint}</p>
            <p className="mt-3 font-mono text-xs text-faint">
              comando esperado: <span className="rounded bg-surface-2 px-1.5 py-0.5 text-ink">{result.diagnostic.command}</span>
            </p>
          </>
        )}
        <p className="mt-3 text-xs text-faint">Nada foi contado como tentativa. JavaScript continua disponível enquanto isso.</p>
      </div>
    );
  }

  return (
    <div className="animate-rise">
      <VerdictBanner mode={mode} result={result} />
      {mode === 'submit' && !result.passed && result.verdict === 'Wrong Answer' && (
        <p className="mt-2 text-xs text-faint">Só o primeiro teste oculto que falhou mostra detalhes, para que a solução não vire um ajuste ao gabarito.</p>
      )}
      <ResultList result={result} />
      {result.stderr && <pre className="code-surface mt-4 max-h-48 overflow-auto rounded-lg border border-err/25 bg-err/[0.04] p-3 text-[12px] whitespace-pre-wrap text-err">{result.stderr}</pre>}
      {result.stdout && (
        <details className="mt-4 rounded-lg border border-line bg-surface-2/50">
          <summary className="cursor-pointer px-3 py-2 font-mono text-xs text-mute">Saída do seu código (print / console.log / echo)</summary>
          <pre className="code-surface max-h-48 overflow-auto border-t border-line px-3 py-2 text-[12px] whitespace-pre-wrap text-ink">{result.stdout}</pre>
        </details>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Área de trabalho                                                    */
/* ------------------------------------------------------------------ */

function Workspace({ exercise, lesson }: { exercise: Exercise; lesson: Lesson }) {
  const navigate = useNavigate();
  const phase = phaseById.get(lesson.phaseId)!;
  const color = NEON_HEX[phase.neonColor];
  const completed = useCompletedSet();
  const solved = completed.has(exercise.id);
  const attempts = useProgressStore((s) => s.failedAttempts[exercise.id] ?? 0);
  const language = useProgressStore((s) => s.preferredLanguage);
  const setPreferredLanguage = useProgressStore((s) => s.setPreferredLanguage);
  const saveDraft = useProgressStore((s) => s.saveDraft);
  const clearDraft = useProgressStore((s) => s.clearDraft);
  const recordSubmission = useProgressStore((s) => s.recordSubmission);

  const [tab, setTab] = useState<'statement' | 'solutions'>('statement');
  const [runState, setRunState] = useState<RunState>({ kind: 'idle' });
  const [runtime, setRuntime] = useState<RuntimeStatus | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [editorVersion, setEditorVersion] = useState(0);
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const busy = runState.kind === 'running';

  useEffect(() => {
    const controller = new AbortController();
    fetchRuntimeStatus(controller.signal).then(setRuntime);
    return () => controller.abort();
  }, []);

  const initialCode = (lang: Language) => useProgressStore.getState().savedCode[exercise.id]?.[lang] ?? exercise.starterCode[lang];

  const run = useCallback(
    async (mode: RunMode) => {
      if (runStateRef.current.kind === 'running') return;
      const code = editorRef.current?.getValue() ?? initialCode(language);
      setRunState({ kind: 'running', mode, language });
      try {
        const result = await executeCode(exercise, language, code, mode);
        setRunState({ kind: 'done', mode, language, result });
        if (mode === 'submit' && result.verdict !== 'Runtime Unavailable') {
          const wasLessonComplete = lesson.exercises.every((e) => useProgressStore.getState().completedExercises.includes(e.id));
          const first = recordSubmission(exercise.id, result.passed);
          if (result.passed) {
            const nowComplete = lesson.exercises.every((e) => useProgressStore.getState().completedExercises.includes(e.id));
            const next = nextLesson(lesson.id);
            if (first && nowComplete && !wasLessonComplete) {
              toast('ok', `Aula ${lessonCode(lesson)} concluída!`, next ? `A aula ${lessonCode(next)} · ${next.title} foi desbloqueada.` : 'Você completou a trilha inteira.');
            } else if (first) {
              toast('ok', 'Accepted!', 'Exercício concluído. As soluções oficiais foram liberadas.');
            }
          }
        }
      } catch (error) {
        setRunState({ kind: 'error', message: error instanceof ExecutorError ? error.message : 'Não foi possível executar o código. Tente de novo.' });
      }
    },
    [exercise, language, lesson, recordSubmission],
  );

  // Ref para os atalhos do Monaco sempre chamarem a versão atual de `run`.
  const runRef = useRef(run);
  const runStateRef = useRef(runState);
  runRef.current = run;
  runStateRef.current = runState;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runRef.current(e.shiftKey ? 'submit' : 'run');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current('run'));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => runRef.current('submit'));
  };

  const switchLanguage = (lang: Language) => {
    if (lang === language || busy) return;
    const current = editorRef.current?.getValue();
    if (current !== undefined) saveDraft(exercise.id, language, current);
    setPreferredLanguage(lang);
    setRunState({ kind: 'idle' });
  };

  const resetCode = () => {
    clearDraft(exercise.id, language);
    editorRef.current?.setValue(exercise.starterCode[language]);
    setEditorVersion((v) => v + 1);
    toast('info', 'Código restaurado', `O código inicial em ${LANGUAGE_LABEL[language]} voltou para o editor.`);
  };

  const siblings = lesson.exercises;
  const index = siblings.findIndex((e) => e.id === exercise.id);
  const runnerOffline = runtime !== null && !runtime.reachable;

  const languageState = (lang: Language): { dot: string; hint: string } => {
    if (runtime === null) return { dot: 'bg-faint', hint: 'verificando…' };
    if (!runtime.reachable) return lang === 'javascript' ? { dot: 'bg-warn', hint: 'roda no navegador' } : { dot: 'bg-err', hint: 'executor local offline' };
    const info = runtime.runtimes[lang];
    if (info?.available) return { dot: 'bg-ok', hint: `${info.command ?? ''} ${info.version ?? ''}`.trim() };
    return { dot: 'bg-err', hint: info?.installHint ?? 'não encontrado' };
  };

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
      {/* Barra do exercício */}
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-surface/60 px-3 sm:px-4">
        <button type="button" onClick={() => navigate('/exercicios')} className="rounded-lg p-1.5 text-mute hover:bg-surface-2 hover:text-ink" aria-label="Voltar para a lista de exercícios">
          <ArrowLeft size={17} />
        </button>
        <p className="min-w-0 truncate text-[13px] text-mute">
          <span className="font-mono text-xs" style={{ color }}>
            Fase {phase.levelNumber} · Aula {lessonCode(lesson)}
          </span>{' '}
          <span className="hidden sm:inline">· {lesson.title}</span>
        </p>
        <nav aria-label="Exercícios desta aula" className="ml-auto flex items-center gap-1">
          <button
            type="button"
            disabled={index <= 0}
            onClick={() => navigate(`/exercicios/${siblings[index - 1].id}`)}
            className="rounded-md p-1 text-mute hover:text-ink disabled:opacity-30"
            aria-label="Exercício anterior"
          >
            <ChevronLeft size={17} />
          </button>
          {siblings.map((ex) => (
            <Link
              key={ex.id}
              to={`/exercicios/${ex.id}`}
              title={ex.title}
              aria-current={ex.id === exercise.id ? 'page' : undefined}
              className={`flex items-center gap-1.5 rounded-md px-2 py-1 font-mono text-xs ${ex.id === exercise.id ? 'bg-surface-3 text-ink' : 'text-mute hover:text-ink'}`}
            >
              <StatusIcon status={completed.has(ex.id) ? 'done' : 'todo'} size={13} />
              {ex.order}
            </Link>
          ))}
          <button
            type="button"
            disabled={index >= siblings.length - 1}
            onClick={() => navigate(`/exercicios/${siblings[index + 1].id}`)}
            className="rounded-md p-1 text-mute hover:text-ink disabled:opacity-30"
            aria-label="Próximo exercício"
          >
            <ChevronRight size={17} />
          </button>
        </nav>
      </div>

      <PanelGroup direction="horizontal" autoSaveId="gc-workspace-h" className="min-h-0 flex-1">
        {/* Enunciado */}
        <Panel defaultSize={42} minSize={26} className="flex flex-col bg-canvas">
          <div role="tablist" aria-label="Painel do exercício" className="flex h-10 shrink-0 items-end gap-1 border-b border-line px-3">
            {(
              [
                ['statement', 'Enunciado', null],
                ['solutions', 'Soluções Oficiais', solved ? null : <Lock key="l" size={12} />],
              ] as const
            ).map(([id, label, icon]) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 border-b-2 px-3 pb-2 text-[13px] transition-colors ${
                  tab === id ? 'border-cyan text-ink' : 'border-transparent text-mute hover:text-ink'
                }`}
              >
                {label} {icon}
                {id === 'solutions' && solved && <span className="font-mono text-[10px] text-faint">Python | JS | PHP</span>}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === 'statement' ? (
              <Statement exercise={exercise} lesson={lesson} language={language} attempts={attempts} solved={solved} />
            ) : (
              <Solutions exercise={exercise} solved={solved} />
            )}
          </div>
        </Panel>

        <PanelResizeHandle className="group relative w-1.5 bg-line/60 transition-colors hover:bg-cyan/50 data-[resize-handle-state=drag]:bg-cyan">
          <span className="absolute top-1/2 left-1/2 h-8 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-line-strong group-hover:bg-cyan" />
        </PanelResizeHandle>

        {/* Editor e console */}
        <Panel defaultSize={58} minSize={34}>
          <PanelGroup direction="vertical" autoSaveId="gc-workspace-v">
            <Panel defaultSize={64} minSize={25} className="flex flex-col">
              <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line bg-surface px-2.5">
                <div role="radiogroup" aria-label="Linguagem" className="flex rounded-lg border border-line bg-canvas p-0.5">
                  {LANGUAGES.map((lang) => {
                    const state = languageState(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        role="radio"
                        aria-checked={lang === language}
                        disabled={busy}
                        onClick={() => switchLanguage(lang)}
                        title={`${LANGUAGE_LABEL[lang]}: ${state.hint}`}
                        className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-xs transition-colors ${
                          lang === language ? 'bg-sky/12 text-sky ring-1 ring-sky/35' : 'text-mute hover:text-ink'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${state.dot}`} aria-hidden="true" />
                        {LANGUAGE_LABEL[lang]}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  disabled={busy}
                  className="ml-auto flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute hover:bg-surface-2 hover:text-ink disabled:opacity-40"
                >
                  <RotateCcw size={13} /> Resetar Código
                </button>
              </div>
              <div className="min-h-0 flex-1 bg-[#0B0F19]">
                <Editor
                  key={`${exercise.id}-${language}-${editorVersion}`}
                  language={MONACO_LANGUAGE[language]}
                  theme={THEME}
                  defaultValue={initialCode(language)}
                  onMount={onMount}
                  onChange={(value) => value !== undefined && saveDraft(exercise.id, language, value)}
                  loading={<p className="p-4 font-mono text-xs text-faint">Carregando editor…</p>}
                  options={{
                    fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
                    fontSize: 13.5,
                    lineHeight: 22,
                    fontLigatures: true,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    smoothScrolling: true,
                    cursorBlinking: 'smooth',
                    cursorSmoothCaretAnimation: 'on',
                    renderLineHighlight: 'all',
                    padding: { top: 14, bottom: 14 },
                    tabSize: 4,
                    automaticLayout: true,
                    bracketPairColorization: { enabled: false },
                    guides: { indentation: true },
                    stickyScroll: { enabled: false },
                    fixedOverflowWidgets: true,
                  }}
                />
              </div>
            </Panel>

            <PanelResizeHandle className="group relative h-1.5 bg-line/60 transition-colors hover:bg-cyan/50 data-[resize-handle-state=drag]:bg-cyan">
              <span className="absolute top-1/2 left-1/2 h-0.5 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-line-strong group-hover:bg-cyan" />
            </PanelResizeHandle>

            <Panel defaultSize={36} minSize={14} className="flex flex-col bg-surface">
              <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-3">
                <span className="flex items-center gap-2 text-[13px] text-mute">
                  <Terminal size={15} /> Console
                </span>
                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run('run')}
                    className="flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-[13px] text-ink transition-colors hover:border-cyan/60 hover:text-cyan disabled:opacity-40"
                  >
                    {busy && runState.mode === 'run' ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} Run
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run('submit')}
                    className="flex items-center gap-1.5 rounded-lg bg-cyan px-3.5 py-1.5 text-[13px] font-semibold text-canvas transition-[background-color,box-shadow] hover:bg-cyan-hover hover:shadow-glow disabled:bg-surface-3 disabled:text-faint disabled:shadow-none"
                  >
                    {busy && runState.mode === 'submit' ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Submit
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
                <ConsoleOutput state={runState} runnerOffline={runnerOffline} />
              </div>
            </Panel>
          </PanelGroup>
        </Panel>
      </PanelGroup>

      <ConfirmDialog
        open={confirmReset}
        title={`Resetar o código em ${LANGUAGE_LABEL[language]}?`}
        confirmLabel="Resetar código"
        tone="danger"
        onClose={() => setConfirmReset(false)}
        onConfirm={resetCode}
      >
        O rascunho salvo deste exercício em {LANGUAGE_LABEL[language]} será trocado pelo código inicial. Os rascunhos nas outras linguagens continuam como estão.
      </ConfirmDialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rota                                                                */
/* ------------------------------------------------------------------ */

export default function ExerciseWorkspace() {
  const { exerciseId = '' } = useParams();
  const completed = useCompletedSet();
  const exercise = exerciseById.get(exerciseId);
  const lesson = exercise ? lessonById.get(exercise.lessonId) : undefined;

  if (!exercise || !lesson) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <p className="text-lg font-semibold text-ink">Exercício não encontrado</p>
        <p className="mt-2 text-sm text-mute">O endereço pode estar incompleto. Escolha um exercício na lista.</p>
        <Link to="/exercicios" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-canvas hover:bg-cyan-hover">
          Ver exercícios
        </Link>
      </div>
    );
  }

  if (!isLessonUnlocked(lesson.id, completed)) {
    const prev = previousLesson(lesson.id);
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <Lock size={26} className="mx-auto text-faint" />
        <p className="mt-4 text-lg font-semibold text-ink">Aula {lessonCode(lesson)} ainda bloqueada</p>
        <p className="mt-2 text-sm leading-relaxed text-mute">Conclua os 3 exercícios da aula anterior para desbloquear.</p>
        <div className="mt-6 flex justify-center gap-2">
          {prev && (
            <Link
              to={`/exercicios/${(prev.exercises.find((e) => !completed.has(e.id)) ?? prev.exercises[0]).id}`}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-canvas hover:bg-cyan-hover"
            >
              Ir para a aula {lessonCode(prev)}
            </Link>
          )}
          <Link
            to={`/conteudos/${lesson.id}`}
            className="inline-flex items-center gap-2 rounded-lg border border-line-strong px-4 py-2 text-sm text-ink hover:border-sky/60 hover:text-sky"
          >
            <Eye size={15} /> Ler o conteúdo
          </Link>
        </div>
      </div>
    );
  }

  return <Workspace key={exercise.id} exercise={exercise} lesson={lesson} />;
}
