import express, { type NextFunction, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exerciseById } from '../src/data/index';
import { LANGUAGES, type Language, type RunMode } from '../src/types/curriculum';
import { RunnerBusyError, runSubmission } from './runner';
import { detectRuntimes } from './runtimes';

const PORT = 3001;
/** Com --serve (usado pelo GeekCode.exe), o mesmo processo também entrega o site compilado em dist/. */
const SERVE_SITE = process.argv.includes('--serve');
const DIST_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const HOST = '127.0.0.1';
const MAX_CODE_CHARS = 60_000;

const app = express();
app.disable('x-powered-by');

/**
 * Defesa contra DNS rebinding e chamadas de outros sites: só aceitamos
 * requisições cujo Host/Origin seja local. O Vite repassa /api via proxy.
 */
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
app.use((req: Request, res: Response, next: NextFunction) => {
  const host = req.headers.host ?? '';
  const origin = req.headers.origin;
  if (!LOCAL_HOST.test(host)) return res.status(403).json({ error: 'Host não permitido.' });
  if (origin) {
    try {
      if (!LOCAL_HOST.test(new URL(origin).host)) return res.status(403).json({ error: 'Origem não permitida.' });
    } catch {
      return res.status(403).json({ error: 'Origem inválida.' });
    }
  }
  next();
});

app.use(express.json({ limit: '200kb' }));

app.get('/api/health', async (_req, res) => {
  const runtimes = await detectRuntimes();
  res.json({
    ok: true,
    runtimes: Object.fromEntries(
      Object.entries(runtimes).map(([k, v]) => [
        k,
        { available: v.available, command: v.command, version: v.version, installHint: v.installHint },
      ]),
    ),
  });
});

app.post('/api/runtimes/refresh', async (_req, res) => {
  await detectRuntimes(true);
  res.json({ ok: true });
});

app.post('/api/execute', async (req, res) => {
  const { language, code, exerciseId, mode } = (req.body ?? {}) as Record<string, unknown>;
  if (typeof language !== 'string' || !LANGUAGES.includes(language as Language)) {
    return res.status(400).json({ error: 'Linguagem inválida. Use python, javascript ou php.' });
  }
  if (mode !== 'run' && mode !== 'submit') return res.status(400).json({ error: 'Modo inválido.' });
  if (typeof code !== 'string' || code.length === 0 || code.length > MAX_CODE_CHARS) {
    return res.status(400).json({ error: `Código vazio ou maior que ${MAX_CODE_CHARS} caracteres.` });
  }
  const exercise = typeof exerciseId === 'string' ? exerciseById.get(exerciseId) : undefined;
  if (!exercise) return res.status(404).json({ error: 'Exercício não encontrado.' });

  try {
    const result = await runSubmission({ language: language as Language, code, exercise, mode: mode as RunMode });
    res.json(result);
  } catch (err) {
    if (err instanceof RunnerBusyError) return res.status(429).json({ error: err.message });
    console.error('[runner] falha inesperada', err);
    res.status(500).json({ error: 'Falha interna do executor. Veja o terminal do servidor.' });
  }
});

if (SERVE_SITE) {
  if (!existsSync(join(DIST_DIR, 'index.html'))) {
    console.error('\n  Site não compilado: rode "npm run build" antes de usar --serve.\n');
    process.exit(1);
  }
  app.use(express.static(DIST_DIR, { index: false, maxAge: '1h' }));
  // Rotas do React Router (/roadmap, /exercicios/...) devolvem o index.html.
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(join(DIST_DIR, 'index.html')));
}

const server = app.listen(PORT, HOST, async () => {
  const runtimes = await detectRuntimes();
  console.log(SERVE_SITE ? `\n  GeekCode aberto em http://${HOST}:${PORT}  (feche esta janela para encerrar)` : `\n  GeekCode runner em http://${HOST}:${PORT}`);
  for (const r of Object.values(runtimes)) {
    console.log(`   ${r.available ? '✔' : '✖'} ${r.language.padEnd(10)} ${r.available ? r.version : `indisponível — ${r.installHint}`}`);
  }
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  A porta ${PORT} já está em uso. Feche a outra janela do GeekCode (ou o "npm run dev") e tente de novo.\n`);
    process.exit(1);
  }
  throw err;
});
