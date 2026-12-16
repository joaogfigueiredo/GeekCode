import { create } from 'zustand';
import { knownExerciseIds } from '../lib/curriculum';
import { addDays, daysBetween, localDateKey } from '../lib/dates';
import { loadProgress, saveProgress } from '../lib/storage';
import type { Language, UserProgress } from '../types/curriculum';

type Streak = UserProgress['streak'];

/** Registra atividade no dia: mesmo dia não muda; dia seguinte soma; lacuna maior recomeça em 1. */
export function registerActivity(streak: Streak, today: string): Streak {
  const activeDates = streak.activeDates.includes(today) ? streak.activeDates : [...streak.activeDates, today].slice(-400);
  if (streak.lastActiveDate === today) return { ...streak, activeDates };
  const gap = streak.lastActiveDate ? daysBetween(streak.lastActiveDate, today) : Infinity;
  const current = gap === 1 ? streak.current + 1 : 1;
  return { current, lastActiveDate: today, activeDates };
}

/** Sequência exibida hoje: continua valendo se a última atividade foi hoje ou ontem. */
export function effectiveStreak(streak: Streak, today: string = localDateKey()): number {
  if (!streak.lastActiveDate) return 0;
  const gap = daysBetween(streak.lastActiveDate, today);
  return gap === 0 || gap === 1 ? streak.current : 0;
}

export function lastDays(streak: Streak, count = 7, today: string = localDateKey()): { date: string; active: boolean }[] {
  const active = new Set(streak.activeDates);
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i - (count - 1));
    return { date, active: active.has(date) };
  });
}

interface ProgressActions {
  /** Resultado de um Submit. Devolve true quando foi a primeira aprovação deste exercício. */
  recordSubmission: (exerciseId: string, accepted: boolean) => boolean;
  saveDraft: (exerciseId: string, language: Language, code: string) => void;
  clearDraft: (exerciseId: string, language: Language) => void;
  setPreferredLanguage: (language: Language) => void;
  replaceAll: (progress: UserProgress) => void;
  resetAll: () => void;
}

export type ProgressStore = UserProgress & ProgressActions & { saveError: string | null };

const initial = loadProgress(knownExerciseIds);

const pick = (s: ProgressStore): UserProgress => ({
  completedExercises: s.completedExercises,
  failedAttempts: s.failedAttempts,
  savedCode: s.savedCode,
  preferredLanguage: s.preferredLanguage,
  streak: s.streak,
});

export const useProgressStore = create<ProgressStore>()((set, get) => ({
  ...initial,
  saveError: null,

  recordSubmission: (exerciseId, accepted) => {
    const state = get();
    if (!accepted) {
      if (state.completedExercises.includes(exerciseId)) return false;
      set({ failedAttempts: { ...state.failedAttempts, [exerciseId]: (state.failedAttempts[exerciseId] ?? 0) + 1 } });
      return false;
    }
    const firstTime = !state.completedExercises.includes(exerciseId);
    set({
      completedExercises: firstTime ? [...state.completedExercises, exerciseId] : state.completedExercises,
      streak: registerActivity(state.streak, localDateKey()),
    });
    return firstTime;
  },

  saveDraft: (exerciseId, language, code) =>
    set((s) => ({ savedCode: { ...s.savedCode, [exerciseId]: { ...s.savedCode[exerciseId], [language]: code } } })),

  clearDraft: (exerciseId, language) =>
    set((s) => {
      const { [language]: _removed, ...rest } = s.savedCode[exerciseId] ?? {};
      const savedCode = { ...s.savedCode };
      if (Object.keys(rest).length > 0) savedCode[exerciseId] = rest;
      else delete savedCode[exerciseId];
      return { savedCode };
    }),

  setPreferredLanguage: (language) => set({ preferredLanguage: language }),

  replaceAll: (progress) => set({ ...progress }),

  resetAll: () =>
    set({
      completedExercises: [],
      failedAttempts: {},
      savedCode: {},
      streak: { current: 0, lastActiveDate: null, activeDates: [] },
    }),
}));

/* Persistência: grava a cada mudança de progresso, agrupando digitação em rajadas. */
let timer: ReturnType<typeof setTimeout> | null = null;
let lastSerialized = JSON.stringify(pick(useProgressStore.getState()));

function flush() {
  timer = null;
  const progress = pick(useProgressStore.getState());
  const serialized = JSON.stringify(progress);
  if (serialized === lastSerialized) return;
  lastSerialized = serialized;
  const result = saveProgress(progress);
  const saveError = result.ok ? null : result.reason;
  if (useProgressStore.getState().saveError !== saveError) useProgressStore.setState({ saveError });
}

useProgressStore.subscribe(() => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 300);
});

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (timer) {
      clearTimeout(timer);
      flush();
    }
  });
}

/** Seletor estável para "concluídos" como Set. */
let cachedList: string[] | null = null;
let cachedSet: ReadonlySet<string> = new Set();
export function useCompletedSet(): ReadonlySet<string> {
  const list = useProgressStore((s) => s.completedExercises);
  if (list !== cachedList) {
    cachedList = list;
    cachedSet = new Set(list);
  }
  return cachedSet;
}
