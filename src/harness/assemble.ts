import type { ExecutionResult, Language, RunMode, TestResult, Verdict } from '../types/curriculum';

/**
 * Monta os arquivos executáveis (código do aluno + prelúdio + harness) e
 * interpreta a saída. Compartilhado pelo runner Node (server/) e pelo
 * fallback em Web Worker (navegador), para que os dois avaliem igual.
 *
 * O código do aluno vem PRIMEIRO no arquivo (JS/PHP) ou é compilado com o
 * nome "solution.py" (Python), para que números de linha em erros batam
 * com o que o aluno vê no editor.
 */

export const markerFor = (nonce: string) => `@@GC_RESULT_${nonce}@@`;

export interface AssembledProgram {
  /** Arquivo a ser executado. */
  entry: string;
  files: Record<string, string>;
}

const PY_BLOCKED = [
  'os.system', 'subprocess.', 'os.exec', 'os.spawn', 'os.posix_spawn', 'os.fork', 'os.forkpty',
  'os.startfile', 'os.kill', 'os.remove', 'os.rmdir', 'os.rename', 'os.mkdir', 'os.chmod',
  'os.truncate', 'os.putenv', 'os.unsetenv', 'os.symlink', 'os.link', 'shutil.', 'socket.',
  'ctypes.dlopen', 'ctypes.dlsym', 'winreg.', 'webbrowser.', 'urllib.', 'http.client.', 'ftplib.',
  'smtplib.', 'telnetlib.', 'glob.', 'pty.', 'resource.setrlimit',
];

function pythonMain(nonce: string, mode: RunMode, harness: string): string {
  return `import sys as _gc_sys, json as _gc_json, os as _gc_os, traceback as _gc_tb
__GC_MODE = ${JSON.stringify(mode)}
_GC_MARK = ${JSON.stringify(markerFor(nonce))}

def __gc_emit(obj):
    _gc_sys.stdout.write('\\n' + _GC_MARK + _gc_json.dumps(obj, ensure_ascii=False) + '\\n')
    _gc_sys.stdout.flush()

def _gc_win_peak():
    return None

if _gc_sys.platform == 'win32':
    try:
        import ctypes as _gcct
        from ctypes import wintypes as _gcwt
        class _GcPmc(_gcct.Structure):
            _fields_ = [('cb', _gcwt.DWORD), ('PageFaultCount', _gcwt.DWORD),
                        ('PeakWorkingSetSize', _gcct.c_size_t), ('WorkingSetSize', _gcct.c_size_t),
                        ('QuotaPeakPagedPoolUsage', _gcct.c_size_t), ('QuotaPagedPoolUsage', _gcct.c_size_t),
                        ('QuotaPeakNonPagedPoolUsage', _gcct.c_size_t), ('QuotaNonPagedPoolUsage', _gcct.c_size_t),
                        ('PagefileUsage', _gcct.c_size_t), ('PeakPagefileUsage', _gcct.c_size_t)]
        _gc_psapi = _gcct.WinDLL('psapi')
        _gc_k32 = _gcct.WinDLL('kernel32')
        # Resolve os símbolos antes do audit hook (que bloqueia ctypes.dlsym).
        _gc_gcp = _gc_k32.GetCurrentProcess
        _gc_gcp.restype = _gcwt.HANDLE
        _gc_gpmi = _gc_psapi.GetProcessMemoryInfo
        _gc_gpmi.argtypes = [_gcwt.HANDLE, _gcct.c_void_p, _gcwt.DWORD]
        def _gc_win_peak():
            c = _GcPmc()
            c.cb = _gcct.sizeof(c)
            _gc_gpmi(_gc_gcp(), _gcct.byref(c), c.cb)
            return c.PeakWorkingSetSize / 1048576
    except Exception:
        pass

try:
    import resource as _gc_resource
except ImportError:
    _gc_resource = None

def __gc_peak_mb():
    try:
        if _gc_resource is not None:
            r = _gc_resource.getrusage(_gc_resource.RUSAGE_SELF).ru_maxrss
            return r / 1048576 if _gc_sys.platform == 'darwin' else r / 1024
        return _gc_win_peak()
    except Exception:
        return None

with open('solution.py', 'r', encoding='utf-8') as _gc_f:
    _gc_src = _gc_f.read()

_GC_BLOCKED = ${JSON.stringify(PY_BLOCKED)}
_GC_WFLAGS = _gc_os.O_WRONLY | _gc_os.O_RDWR | _gc_os.O_APPEND | _gc_os.O_CREAT | _gc_os.O_TRUNC

def _gc_audit(event, args):
    for p in _GC_BLOCKED:
        if event == p or (p.endswith('.') and event.startswith(p)):
            raise RuntimeError('Sandbox do GeekCode: a operação "' + event + '" não é permitida nos exercícios.')
    if event == 'open':
        mode = args[1] if len(args) > 1 else None
        flags = args[2] if len(args) > 2 else 0
        if (isinstance(mode, str) and any(c in mode for c in 'wax+')) or (mode is None and isinstance(flags, int) and flags & _GC_WFLAGS):
            raise RuntimeError('Sandbox do GeekCode: escrita em arquivos não é permitida nos exercícios.')

_gc_sys.addaudithook(_gc_audit)

try:
    _gc_code = compile(_gc_src, 'solution.py', 'exec')
except SyntaxError as _gc_e:
    _gc_sys.stderr.write(''.join(_gc_tb.format_exception_only(type(_gc_e), _gc_e)))
    _gc_sys.exit(3)

exec(_gc_code, globals())
${harness}`;
}

function stripPhpOpenTag(code: string): { body: string; endsInHtml: boolean } {
  const trimmed = code.replace(/^﻿/, '');
  const closes = /\?>\s*$/.test(trimmed);
  return { body: trimmed, endsInHtml: closes };
}

export function assemble(
  language: Language,
  userCode: string,
  harness: string,
  opts: { nonce: string; mode: RunMode },
): AssembledProgram {
  const mark = markerFor(opts.nonce);
  switch (language) {
    case 'python':
      return {
        entry: 'main.py',
        files: { 'solution.py': userCode, 'main.py': pythonMain(opts.nonce, opts.mode, harness) },
      };
    case 'javascript': {
      const prelude = [
        `const __MODE = ${JSON.stringify(opts.mode)};`,
        `const __emit = (o) => { process.stdout.write('\\n' + ${JSON.stringify(mark)} + JSON.stringify(o) + '\\n', () => process.exit(0)); };`,
        `const __memMb = () => process.memoryUsage().rss / 1048576;`,
      ].join('\n');
      return { entry: 'solution.mjs', files: { 'solution.mjs': `${userCode}\n;\n${prelude}\n${harness}` } };
    }
    case 'php': {
      const { body, endsInHtml } = stripPhpOpenTag(userCode);
      const hasOpenTag = /^\s*<\?php/.test(body);
      const user = (hasOpenTag ? body : `<?php\n${body}`).replace(/declare\s*\(\s*strict_types\s*=\s*1\s*\)\s*;/, '');
      const prelude = [
        `$GLOBALS['__GC_MODE'] = ${JSON.stringify(opts.mode)};`,
        `function __gc_emit($o) { echo "\\n" . ${JSON.stringify(mark).replace(/\$/g, '\\$')} . json_encode($o, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION) . "\\n"; }`,
      ].join('\n');
      return {
        entry: 'solution.php',
        files: { 'solution.php': `${user}\n${endsInHtml ? '<?php\n' : ''}${prelude}\n${harness}` },
      };
    }
  }
}

/** Prelúdio para o fallback em Web Worker (apenas JavaScript). Ocupa uma linha. */
export function workerSource(userCode: string, harness: string, mode: RunMode): string {
  const header =
    `(() => { const out = []; self.__gcOut = out; const fmt = (v) => { try { return typeof v === 'string' ? v : JSON.stringify(v); } catch (e) { return String(v); } }; ` +
    `for (const k of ['log','info','warn','error','debug']) { console[k] = (...a) => out.push(a.map(fmt).join(' ')); } ` +
    `for (const k of ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','indexedDB','caches']) { try { self[k] = undefined; } catch (e) {} } })();`;
  const footer = [
    `const __MODE = ${JSON.stringify(mode)};`,
    `const __emit = (o) => { postMessage({ type: 'result', payload: o, stdout: self.__gcOut.join('\\n') }); };`,
    `const __memMb = () => null;`,
  ].join('\n');
  return `${header}\n${userCode}\n;\n${footer}\n${harness}`;
}

export interface DriverPayload {
  results: (TestResult & { runtime?: boolean })[];
  timeMs: number;
  memoryMb: number | null;
}

export function extractPayload(stdout: string, nonce: string): { payload: DriverPayload | null; userStdout: string } {
  const mark = markerFor(nonce);
  const lines = stdout.split(/\r?\n/);
  let payload: DriverPayload | null = null;
  const rest: string[] = [];
  for (const line of lines) {
    if (line.startsWith(mark)) {
      try {
        payload = JSON.parse(line.slice(mark.length)) as DriverPayload;
      } catch {
        payload = null;
      }
    } else {
      rest.push(line);
    }
  }
  return { payload, userStdout: rest.join('\n').trim() };
}

/**
 * Converte o JSON do driver no contrato público. Em modo submit, os testes
 * ocultos só revelam detalhes do PRIMEIRO caso que falhou.
 */
export function summarize(
  payload: DriverPayload,
  mode: RunMode,
  memoryLimitMb: number,
): Pick<ExecutionResult, 'passed' | 'verdict' | 'totalTests' | 'passedTests' | 'results' | 'memoryMb'> {
  const results = payload.results;
  const passedTests = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed);
  const memoryMb = typeof payload.memoryMb === 'number' ? Math.round(payload.memoryMb * 10) / 10 : null;

  let verdict: Verdict = 'Accepted';
  if (failed.length) verdict = failed.some((r) => r.runtime) ? 'Runtime Error' : 'Wrong Answer';
  if (verdict === 'Accepted' && memoryMb !== null && memoryMb > memoryLimitMb) verdict = 'Memory Limit Exceeded';

  let revealedHidden = false;
  const publicResults: TestResult[] = results.map((r) => {
    const base: TestResult = { name: r.name, passed: r.passed, hidden: !!r.hidden };
    if (r.passed) return base;
    if (r.hidden && mode === 'submit') {
      if (revealedHidden) return base;
      revealedHidden = true;
    }
    return { ...base, error: r.error, expected: r.expected ?? undefined, actual: r.actual ?? undefined };
  });

  return {
    passed: verdict === 'Accepted' && results.length > 0,
    verdict,
    totalTests: results.length,
    passedTests,
    results: publicResults,
    memoryMb,
  };
}
