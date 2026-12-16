import { allExercises, allLessons, curriculum } from '../data';
import type { Lesson, NeonColor } from '../types/curriculum';

/** Ids conhecidos, usados para validar backups e dados salvos. */
export const knownExerciseIds: ReadonlySet<string> = new Set(allExercises.map((e) => e.id));

export const NEON_HEX: Record<NeonColor, string> = {
  cyan: '#00F5D4',
  blue: '#3B82F6',
  green: '#00E676',
  pink: '#FF2A85',
};

export function phaseColor(phaseId: string): string {
  const phase = curriculum.find((p) => p.id === phaseId);
  return phase ? NEON_HEX[phase.neonColor] : NEON_HEX.cyan;
}

/** "Aula 2.3" a partir do nível da fase e da ordem da aula. */
export function lessonCode(lesson: Lesson): string {
  const phase = curriculum.find((p) => p.id === lesson.phaseId);
  return `${phase?.levelNumber ?? '?'}.${lesson.order}`;
}

export function lessonCompletedCount(lesson: Lesson, completed: ReadonlySet<string>): number {
  return lesson.exercises.filter((e) => completed.has(e.id)).length;
}

/**
 * Desbloqueio estrito: a aula 1.1 está sempre aberta; cada aula seguinte
 * (inclusive atravessando fases) exige os 3 exercícios da anterior.
 */
export function isLessonUnlocked(lessonId: string, completed: ReadonlySet<string>): boolean {
  const index = allLessons.findIndex((l) => l.id === lessonId);
  if (index <= 0) return index === 0;
  const previous = allLessons[index - 1];
  return previous.exercises.every((e) => completed.has(e.id));
}

export function previousLesson(lessonId: string): Lesson | null {
  const index = allLessons.findIndex((l) => l.id === lessonId);
  return index > 0 ? allLessons[index - 1] : null;
}

export function nextLesson(lessonId: string): Lesson | null {
  const index = allLessons.findIndex((l) => l.id === lessonId);
  return index >= 0 && index < allLessons.length - 1 ? allLessons[index + 1] : null;
}

export const MAX_ATTEMPTS_BEFORE_HELP = 5;
