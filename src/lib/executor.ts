import { summarize, workerSource } from '../harness/assemble';
import type { DriverPayload } from '../harness/assemble';
import type { Exercise, ExecutionResult, Language, RunMode } from '../types/curriculum';

/**
 * Cliente do executor. Caminho principal: runner local (POST /api/execute).
 * Se o runner não responder, JavaScript roda num Web Worker isolado
 * (sem rede, com tempo limite); Python e PHP recebem um diagnóstico claro.
 */

export interface RuntimeStatus {
  reachable: boolean;
  runtimes: Partial<Record<Language, { available: boolean; command: string | null; version: string | null; installHint: string }>>;
}

export async function fetchRuntimeStatus(signal?: AbortSignal): Promise<RuntimeStatus> {
  try {
    const res = await fetch('/api/health', { signal, headers: { accept: 'application/json' } });
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return { reachable: false, runtimes: {} };
    const body = (await res.json()) as { runtimes?: RuntimeStatus['runtimes'] };
    return { reachable: true, runtimes: body.runtimes ?? {} };
  } catch {
    return { reachable: false, runtimes: {} };
  }
}

export class ExecutorError extends Error {}

class RunnerUnreachable extends Error {}

async function runOnServer(exercise: Exercise, language: Language, code: string, mode: RunMode): Promise<ExecutionResult> {
  let res: Response;
  try {
    res = await fetch('/api/execute', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ language, code, exerciseId: exercise.id, mode }),
    });
  } catch {
    throw new RunnerUnreachable();
  }
  const isJson = res.headers.get('content-type')?.includes('application/json');
  // O proxy do Vite responde 5xx sem JSON quando o runner está desligado.
  if (!isJson) throw new RunnerUnreachable();
  const body = await res.json();
  if (!res.ok) throw new ExecutorError(typeof body?.error === 'string' ? body.error : `Erro ${res.status} no executor.`);
  return body as ExecutionResult;
}

function runInWorker(exercise: Exercise, code: string, mode: RunMode): Promise<ExecutionResult> {
  const source = workerSource(code, exercise.testHarness.javascript, mode);
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const worker = new Worker(url);
  const started = performance.now();
  const base = { memoryMb: null, engine: 'browser-worker' as const };

  return new Promise<ExecutionResult>((resolve) => {
    const finish = (result: ExecutionResult) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(result);
    };

    const timer = setTimeout(() => {
      finish({
        ...base,
        passed: false,
        verdict: 'Time Limit Exceeded',
        totalTests: 0,
        passedTests: 0,
        executionTimeMs: Math.round(performance.now() - started),
        results: [],
        stderr: `Execução interrompida após ${exercise.timeLimitMs} ms (limite do exercício).`,
      });
    }, exercise.timeLimitMs + 500);

    worker.onmessage = (event: MessageEvent<{ type: string; payload: DriverPayload; stdout: string }>) => {
      if (event.data?.type !== 'result') return;
      const summary = summarize(event.data.payload, mode, exercise.memoryLimitMb);
      const timeMs = Math.round(event.data.payload.timeMs * 100) / 100;
      const verdict = summary.verdict === 'Accepted' && timeMs > exercise.timeLimitMs ? 'Time Limit Exceeded' : summary.verdict;
      finish({
        ...base,
        ...summary,
        memoryMb: null,
        verdict,
        passed: verdict === 'Accepted' && summary.passed,
        executionTimeMs: timeMs,
        stdout: event.data.stdout || undefined,
      });
    };

    worker.onerror = (event: ErrorEvent) => {
      event.preventDefault();
      const message = event.message || 'Erro ao carregar o código.';
      finish({
        ...base,
        passed: false,
        verdict: /SyntaxError/.test(message) ? 'Compilation Error' : 'Runtime Error',
        totalTests: 0,
        passedTests: 0,
        executionTimeMs: Math.round(performance.now() - started),
        results: [],
        stderr: event.lineno ? `${message} (linha ${event.lineno})` : message,
      });
    };
  });
}

export async function executeCode(exercise: Exercise, language: Language, code: string, mode: RunMode): Promise<ExecutionResult> {
  try {
    return await runOnServer(exercise, language, code, mode);
  } catch (error) {
    if (!(error instanceof RunnerUnreachable)) throw error;
  }
  if (language === 'javascript') return runInWorker(exercise, code, mode);
  return {
    passed: false,
    verdict: 'Runtime Unavailable',
    totalTests: 0,
    passedTests: 0,
    executionTimeMs: 0,
    memoryMb: null,
    results: [],
    engine: 'browser-worker',
    diagnostic: {
      command: 'npm run dev',
      installHint:
        'O executor local (porta 3001) não respondeu. Python e PHP só rodam por ele. Inicie tudo com "npm run dev" na pasta do projeto. JavaScript continua funcionando no navegador.',
    },
  };
}
