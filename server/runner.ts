import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assemble, extractPayload, summarize } from '../src/harness/assemble';
import type { ExecutionResult, Exercise, Language, RunMode } from '../src/types/curriculum';
import { detectRuntimes, INSTALL_HINTS } from './runtimes';

/**
 * Executor isolado por processo:
 *  - diretório temporário próprio (mkdtemp) apagado no finally;
 *  - spawn SEM shell, stdin fechado, ambiente mínimo (sem segredos do usuário);
 *  - timeout rígido com kill da árvore de processos;
 *  - limite de saída (stdout/stderr) para não travar o servidor;
 *  - restrições por linguagem: Node com --permission (sem fs/rede/child_process),
 *    PHP com -n + disable_functions + open_basedir, Python com audit hook.
 * É uma barreira para erros acidentais de um estudante, não uma jaula para
 * código malicioso: o servidor só escuta em 127.0.0.1.
 */

const MAX_OUTPUT_BYTES = 512 * 1024;
const MAX_USER_STDOUT = 8 * 1024;
const STARTUP_SLACK_MS = 1500;

export interface RunRequest {
  language: Language;
  code: string;
  exercise: Exercise;
  mode: RunMode;
}

function minimalEnv(tmp: string): NodeJS.ProcessEnv {
  const keep = ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT', 'LANG'];
  const env: NodeJS.ProcessEnv = {};
  for (const k of keep) if (process.env[k]) env[k] = process.env[k];
  env.TEMP = tmp;
  env.TMP = tmp;
  env.TMPDIR = tmp;
  env.HOME = tmp;
  env.PYTHONHASHSEED = '0';
  return env;
}

function killTree(pid: number | undefined) {
  if (!pid) return;
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else {
      process.kill(-pid, 'SIGKILL');
    }
  } catch {
    /* processo já terminou */
  }
}

function argsFor(language: Language, entry: string, tmp: string, memoryMb: number, base: string[]): string[] {
  switch (language) {
    case 'javascript': {
      const flags = [`--max-old-space-size=${Math.max(32, memoryMb)}`, '--disable-warning=ExperimentalWarning'];
      if (process.allowedNodeEnvironmentFlags.has('--permission')) flags.unshift('--permission');
      return [...flags, entry];
    }
    case 'python':
      return [...base, '-I', '-B', '-X', 'utf8', entry];
    case 'php': {
      const disabled = [
        'exec', 'shell_exec', 'system', 'passthru', 'proc_open', 'popen', 'pcntl_exec', 'pcntl_fork',
        'dl', 'putenv', 'mail', 'fsockopen', 'pfsockopen', 'stream_socket_client', 'stream_socket_server',
        'curl_exec', 'curl_multi_exec', 'link', 'symlink', 'unlink', 'rename', 'rmdir', 'mkdir', 'chmod',
        'chown', 'file_put_contents', 'set_time_limit', 'ini_set',
      ].join(',');
      return [
        '-n',
        '-d', `memory_limit=${memoryMb}M`,
        '-d', 'display_errors=stderr',
        '-d', 'error_reporting=E_ALL',
        '-d', 'log_errors=0',
        '-d', 'html_errors=0',
        '-d', 'allow_url_fopen=0',
        '-d', 'allow_url_include=0',
        '-d', `open_basedir=${tmp}`,
        '-d', `disable_functions=${disabled}`,
        entry,
      ];
    }
  }
}

function classifyCrash(language: Language, stderr: string): ExecutionResult['verdict'] {
  if (/heap out of memory|Allowed memory size|MemoryError/i.test(stderr)) return 'Memory Limit Exceeded';
  if (language === 'python' && /SyntaxError|IndentationError|TabError/.test(stderr)) return 'Compilation Error';
  if (language === 'php' && /PHP Parse error|Parse error:|PHP Fatal error:\s+Cannot (re)?declare/i.test(stderr)) return 'Compilation Error';
  if (language === 'javascript' && /SyntaxError/.test(stderr)) return 'Compilation Error';
  return 'Runtime Error';
}

/** Remove caminhos temporários das mensagens para não poluir o console. */
function tidy(text: string, tmp: string): string {
  const escaped = tmp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text
    .replace(new RegExp(escaped + '[\\\\/]?', 'gi'), '')
    .replace(/file:\/\/\/?[^\s)]*?solution\.mjs/g, 'solution.mjs')
    .slice(0, 6000);
}

// Semáforo simples: no máximo 2 execuções simultâneas, fila de até 8.
const MAX_CONCURRENT = 2;
const MAX_QUEUE = 8;
let running = 0;
const queue: (() => void)[] = [];

export class RunnerBusyError extends Error {}

async function acquire() {
  if (running < MAX_CONCURRENT) {
    running++;
    return;
  }
  if (queue.length >= MAX_QUEUE) throw new RunnerBusyError('Executor ocupado. Tente novamente em instantes.');
  await new Promise<void>((resolve) => queue.push(resolve));
  running++;
}

function release() {
  running--;
  queue.shift()?.();
}

export async function runSubmission(req: RunRequest): Promise<ExecutionResult> {
  const { language, code, exercise, mode } = req;
  const runtimes = await detectRuntimes();
  const rt = runtimes[language];

  const unavailable = (detail?: string): ExecutionResult => ({
    passed: false,
    verdict: 'Runtime Unavailable',
    totalTests: 0,
    passedTests: 0,
    executionTimeMs: 0,
    memoryMb: null,
    results: [],
    stderr: detail,
    diagnostic: { command: language === 'python' ? 'python' : language, installHint: INSTALL_HINTS[language] },
    engine: 'local-runner',
  });

  if (!rt.available || !rt.resolved) return unavailable();

  await acquire();
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'geekcode-'));
  try {
    const nonce = randomBytes(12).toString('hex');
    const program = assemble(language, code, exercise.testHarness[language], { nonce, mode });
    for (const [name, content] of Object.entries(program.files)) {
      await writeFile(path.join(tmp, name), content, 'utf8');
    }

    const args = argsFor(language, program.entry, tmp, exercise.memoryLimitMb, rt.resolved.baseArgs);
    const hardTimeout = exercise.timeLimitMs + STARTUP_SLACK_MS;

    const outcome = await new Promise<{
      stdout: string;
      stderr: string;
      exitCode: number | null;
      timedOut: boolean;
      overflow: boolean;
      elapsedMs: number;
      spawnError?: NodeJS.ErrnoException;
    }>((resolve) => {
      const started = process.hrtime.bigint();
      let stdout = '';
      let stderr = '';
      let bytes = 0;
      let timedOut = false;
      let overflow = false;
      let settled = false;
      const finish = (exitCode: number | null, spawnError?: NodeJS.ErrnoException) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
        resolve({ stdout, stderr, exitCode, timedOut, overflow, elapsedMs, spawnError });
      };

      const child = spawn(rt.resolved!.cmd, args, {
        cwd: tmp,
        env: minimalEnv(tmp),
        shell: false,
        windowsHide: true,
        detached: process.platform !== 'win32',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const onData = (target: 'out' | 'err') => (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > MAX_OUTPUT_BYTES) {
          overflow = true;
          killTree(child.pid);
          return;
        }
        if (target === 'out') stdout += chunk.toString('utf8');
        else stderr += chunk.toString('utf8');
      };
      child.stdout.on('data', onData('out'));
      child.stderr.on('data', onData('err'));
      child.on('error', (err) => finish(null, err));
      child.on('close', (codeExit) => finish(codeExit));
      const timer = setTimeout(() => {
        timedOut = true;
        killTree(child.pid);
      }, hardTimeout);
    });

    if (outcome.spawnError) {
      if (outcome.spawnError.code === 'ENOENT') {
        await detectRuntimes(true);
        return unavailable(`Comando "${rt.resolved.cmd}" não encontrado no PATH (ENOENT).`);
      }
      throw outcome.spawnError;
    }

    const { payload, userStdout } = extractPayload(outcome.stdout, nonce);
    const stderr = tidy(outcome.stderr, tmp);
    const stdoutShown = userStdout.length > MAX_USER_STDOUT ? userStdout.slice(0, MAX_USER_STDOUT) + '\n…(saída truncada)' : userStdout;
    const executionTimeMs = Math.round((payload?.timeMs ?? outcome.elapsedMs) * 10) / 10;

    if (outcome.timedOut) {
      return {
        passed: false,
        verdict: 'Time Limit Exceeded',
        totalTests: payload?.results.length ?? 0,
        passedTests: 0,
        executionTimeMs: Math.round(outcome.elapsedMs),
        memoryMb: null,
        results: [],
        stdout: stdoutShown,
        stderr: `Execução interrompida após ${hardTimeout} ms (limite do exercício: ${exercise.timeLimitMs} ms). Procure laços infinitos ou algoritmos com complexidade alta.`,
        engine: 'local-runner',
      };
    }
    if (outcome.overflow) {
      return {
        passed: false,
        verdict: 'Runtime Error',
        totalTests: 0,
        passedTests: 0,
        executionTimeMs: Math.round(outcome.elapsedMs),
        memoryMb: null,
        results: [],
        stderr: 'Saída excedeu 512 KB. Remova prints dentro de laços.',
        engine: 'local-runner',
      };
    }
    if (!payload) {
      return {
        passed: false,
        verdict: classifyCrash(language, stderr),
        totalTests: 0,
        passedTests: 0,
        executionTimeMs: Math.round(outcome.elapsedMs),
        memoryMb: null,
        results: [],
        stdout: stdoutShown,
        stderr: stderr || `O processo terminou com código ${outcome.exitCode} sem produzir resultados.`,
        engine: 'local-runner',
      };
    }

    const summary = summarize(payload, mode, exercise.memoryLimitMb);
    const timeExceeded = payload.timeMs > exercise.timeLimitMs;
    return {
      ...summary,
      passed: summary.passed && !timeExceeded,
      verdict: summary.passed && timeExceeded ? 'Time Limit Exceeded' : summary.verdict,
      executionTimeMs,
      stdout: stdoutShown || undefined,
      stderr: stderr || undefined,
      engine: 'local-runner',
    };
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
    release();
  }
}
