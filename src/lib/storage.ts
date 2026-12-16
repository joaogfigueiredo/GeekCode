import { LANGUAGES, type Language, type UserProgress } from '../types/curriculum';
import { isDateKey } from './dates';

/**
 * Persistência 100% local. Um único registro versionado no localStorage,
 * com migração entre versões e validação rigorosa de backups importados.
 */

export const STORAGE_KEY = 'geekcode:progress';
export const SCHEMA_VERSION = 2;
const MAX_CODE_CHARS = 60_000;
const MAX_ACTIVE_DATES = 400;

interface StoredEnvelope {
  app: 'geekcode';
  schemaVersion: number;
  savedAt: string;
  progress: UserProgress;
}

export function emptyProgress(): UserProgress {
  return {
    completedExercises: [],
    failedAttempts: {},
    savedCode: {},
    preferredLanguage: 'python',
    streak: { current: 0, lastActiveDate: null, activeDates: [] },
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isLanguage = (v: unknown): v is Language => typeof v === 'string' && (LANGUAGES as readonly string[]).includes(v);

/**
 * Normaliza qualquer objeto parecido com progresso. Campos inválidos são
 * descartados (nunca confiamos no conteúdo de um arquivo importado), e ids
 * que não existem no currículo atual são ignorados.
 */
export function sanitizeProgress(raw: unknown, knownExerciseIds: ReadonlySet<string>): UserProgress {
  const base = emptyProgress();
  if (!isObject(raw)) return base;

  if (Array.isArray(raw.completedExercises)) {
    base.completedExercises = [...new Set(raw.completedExercises.filter((id): id is string => typeof id === 'string' && knownExerciseIds.has(id)))];
  }

  if (isObject(raw.failedAttempts)) {
    for (const [id, count] of Object.entries(raw.failedAttempts)) {
      if (knownExerciseIds.has(id) && Number.isInteger(count) && (count as number) >= 0) {
        base.failedAttempts[id] = Math.min(count as number, 9999);
      }
    }
  }

  if (isObject(raw.savedCode)) {
    for (const [id, byLang] of Object.entries(raw.savedCode)) {
      if (!knownExerciseIds.has(id) || !isObject(byLang)) continue;
      const clean: Partial<Record<Language, string>> = {};
      for (const [lang, code] of Object.entries(byLang)) {
        if (isLanguage(lang) && typeof code === 'string' && code.length <= MAX_CODE_CHARS) clean[lang] = code;
      }
      if (Object.keys(clean).length > 0) base.savedCode[id] = clean;
    }
  }

  if (isLanguage(raw.preferredLanguage)) base.preferredLanguage = raw.preferredLanguage;

  if (isObject(raw.streak)) {
    const s = raw.streak;
    const dates = Array.isArray(s.activeDates) ? [...new Set(s.activeDates.filter(isDateKey))].sort().slice(-MAX_ACTIVE_DATES) : [];
    base.streak = {
      current: Number.isInteger(s.current) && (s.current as number) >= 0 ? (s.current as number) : 0,
      lastActiveDate: isDateKey(s.lastActiveDate) ? s.lastActiveDate : (dates.at(-1) ?? null),
      activeDates: dates,
    };
  }

  return base;
}

/** v1 guardava o progresso solto, sem envelope e com `streak` como número. */
function migrate(raw: unknown): unknown {
  if (!isObject(raw)) return raw;
  if (raw.app === 'geekcode' && typeof raw.schemaVersion === 'number') {
    return raw.schemaVersion > SCHEMA_VERSION ? null : raw.progress;
  }
  if ('completedExercises' in raw) {
    const legacy = { ...raw };
    if (typeof legacy.streak === 'number') {
      legacy.streak = { current: legacy.streak, lastActiveDate: legacy.lastActiveDate ?? null, activeDates: [] };
    }
    return legacy;
  }
  return null;
}

export function loadProgress(knownExerciseIds: ReadonlySet<string>): UserProgress {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text) return emptyProgress();
    return sanitizeProgress(migrate(JSON.parse(text)), knownExerciseIds);
  } catch {
    return emptyProgress();
  }
}

export type SaveResult = { ok: true } | { ok: false; reason: string };

export function saveProgress(progress: UserProgress): SaveResult {
  const envelope: StoredEnvelope = { app: 'geekcode', schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString(), progress };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return { ok: true };
  } catch (error) {
    const quota = error instanceof DOMException && error.name === 'QuotaExceededError';
    return { ok: false, reason: quota ? 'O armazenamento local do navegador está cheio.' : 'Não foi possível salvar no navegador.' };
  }
}

export function buildBackup(progress: UserProgress): string {
  const envelope: StoredEnvelope = { app: 'geekcode', schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString(), progress };
  return JSON.stringify(envelope, null, 2);
}

export type ImportResult = { ok: true; progress: UserProgress; completed: number } | { ok: false; reason: string };

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export async function readBackupFile(file: File, knownExerciseIds: ReadonlySet<string>): Promise<ImportResult> {
  if (file.size > MAX_BACKUP_BYTES) return { ok: false, reason: 'Arquivo grande demais para ser um backup do GeekCode (limite de 5 MB).' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    return { ok: false, reason: 'O arquivo não é um JSON válido.' };
  }
  if (!isObject(parsed) || parsed.app !== 'geekcode' || typeof parsed.schemaVersion !== 'number') {
    return { ok: false, reason: 'Este JSON não é um backup do GeekCode.' };
  }
  if (parsed.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, reason: `Backup criado por uma versão mais nova (esquema ${parsed.schemaVersion}). Atualize o GeekCode.` };
  }
  const progress = sanitizeProgress(migrate(parsed), knownExerciseIds);
  return { ok: true, progress, completed: progress.completedExercises.length };
}
