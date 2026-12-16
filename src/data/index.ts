import type { Exercise, Lesson, Phase } from '../types/curriculum';
import { phase1 } from './phase1';
import { phase2 } from './phase2';
import { phase3 } from './phase3';
import { phase4 } from './phase4';

export const curriculum: Phase[] = [phase1, phase2, phase3, phase4];

export const allLessons: Lesson[] = curriculum.flatMap((p) => p.lessons);
export const allExercises: Exercise[] = allLessons.flatMap((l) => l.exercises);

export const phaseById = new Map(curriculum.map((p) => [p.id, p]));
export const lessonById = new Map(allLessons.map((l) => [l.id, l]));
export const exerciseById = new Map(allExercises.map((e) => [e.id, e]));
