import type { Phase } from '../types/curriculum';
import { lesson11 } from './phase1/lesson-1-1';
import { lesson12 } from './phase1/lesson-1-2';
import { lesson13 } from './phase1/lesson-1-3';

export const phase1: Phase = {
  id: 'phase-1',
  levelNumber: 1,
  title: 'Código Limpo e Modelagem',
  subtitle: 'O básico sólido: classes coesas, padrões de projeto e testes como ferramenta de design.',
  neonColor: 'cyan',
  lessons: [lesson11, lesson12, lesson13],
};
