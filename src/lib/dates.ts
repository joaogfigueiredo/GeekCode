/** Datas de calendário local no formato YYYY-MM-DD (sem fuso: o dia é o do usuário). */

export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Diferença em dias de calendário entre duas chaves (b − a). Imune a horário de verão. */
export function daysBetween(a: string, b: string): number {
  const utc = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}

export function addDays(key: string, delta: number): string {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + delta);
  return localDateKey(date);
}

export function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

const WEEKDAY = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const FULL = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

export function weekdayInitial(key: string): string {
  return WEEKDAY.format(parseDateKey(key)).replace('.', '').slice(0, 1).toUpperCase();
}

export function longDate(key: string): string {
  return FULL.format(parseDateKey(key));
}
