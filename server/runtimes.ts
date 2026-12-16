import { spawn } from 'node:child_process';
import type { Language } from '../src/types/curriculum';

/**
 * Descobre quais interpretadores existem no PATH. No Windows, "python3" costuma
 * ser um atalho da Microsoft Store que não executa nada (sai com código 9009),
 * por isso cada candidato é validado pela saída de "--version".
 */

export interface RuntimeInfo {
  language: Language;
  available: boolean;
  command: string | null;
  version: string | null;
  installHint: string;
}

const isWindows = process.platform === 'win32';

const CANDIDATES: Record<Exclude<Language, 'javascript'>, { cmd: string; args: string[]; expect: RegExp }[]> = {
  python: (isWindows
    ? [
        { cmd: 'python', args: ['--version'], expect: /Python 3\.(\d+)/ },
        { cmd: 'py', args: ['-3', '--version'], expect: /Python 3\.(\d+)/ },
        { cmd: 'python3', args: ['--version'], expect: /Python 3\.(\d+)/ },
      ]
    : [
        { cmd: 'python3', args: ['--version'], expect: /Python 3\.(\d+)/ },
        { cmd: 'python', args: ['--version'], expect: /Python 3\.(\d+)/ },
      ]),
  php: [{ cmd: 'php', args: ['-n', '-r', 'echo PHP_VERSION;'], expect: /^(8\.\d+\.\d+)/ }],
};

export const INSTALL_HINTS: Record<Language, string> = {
  python: isWindows
    ? 'Instale o Python 3.10+ com: winget install Python.Python.3.12 (ou python.org) e reinicie o terminal.'
    : 'Instale o Python 3.10+ (ex.: sudo apt install python3 ou brew install python) e reinicie o terminal.',
  php: isWindows
    ? 'Instale o PHP 8.1+ com: winget install PHP.PHP.8.3 (ou windows.php.net) e garanta que "php" está no PATH.'
    : 'Instale o PHP 8.1+ (ex.: sudo apt install php-cli ou brew install php) e reinicie o terminal.',
  javascript: 'O JavaScript usa o próprio Node.js que roda o servidor.',
};

function probe(cmd: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    let out = '';
    let settled = false;
    const done = (v: string | null) => {
      if (!settled) {
        settled = true;
        resolve(v);
      }
    };
    try {
      const child = spawn(cmd, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      child.stdout.on('data', (d) => (out += d));
      child.stderr.on('data', (d) => (out += d));
      child.on('error', () => done(null));
      child.on('close', (code) => done(code === 0 ? out.trim() : null));
      setTimeout(() => {
        child.kill();
        done(null);
      }, 5000);
    } catch {
      done(null);
    }
  });
}

/** Comando + argumentos-base para cada linguagem, descobertos uma única vez. */
export interface ResolvedRuntime {
  cmd: string;
  baseArgs: string[];
}

let cache: Promise<Record<Language, RuntimeInfo & { resolved: ResolvedRuntime | null }>> | null = null;

export function detectRuntimes(force = false) {
  if (!cache || force) {
    cache = (async () => {
      const result = {
        javascript: {
          language: 'javascript' as const,
          available: true,
          command: 'node',
          version: process.version,
          installHint: INSTALL_HINTS.javascript,
          resolved: { cmd: process.execPath, baseArgs: [] },
        },
      } as unknown as Record<Language, RuntimeInfo & { resolved: ResolvedRuntime | null }>;

      for (const language of ['python', 'php'] as const) {
        let found: (RuntimeInfo & { resolved: ResolvedRuntime | null }) | null = null;
        for (const c of CANDIDATES[language]) {
          const out = await probe(c.cmd, c.args);
          const m = out?.match(c.expect);
          if (!m) continue;
          if (language === 'python' && Number(m[1]) < 8) continue;
          found = {
            language,
            available: true,
            command: [c.cmd, ...c.args.filter((a) => a === '-3')].join(' '),
            version: out!.split(/\r?\n/)[0],
            installHint: INSTALL_HINTS[language],
            resolved: { cmd: c.cmd, baseArgs: c.args.filter((a) => a === '-3') },
          };
          break;
        }
        result[language] = found ?? {
          language,
          available: false,
          command: null,
          version: null,
          installHint: INSTALL_HINTS[language],
          resolved: null,
        };
      }
      return result;
    })();
  }
  return cache;
}
