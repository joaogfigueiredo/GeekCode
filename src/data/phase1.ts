import type { Phase } from '../types/curriculum';
import { lesson11 } from './library/solid-calisthenics';
import { lesson12 } from './library/design-patterns';
import { lesson13 } from './library/automated-testing';

export const phase1: Phase = {
  id: 'phase-1',
  levelNumber: 1,
  title: 'Código Limpo e Modelagem',
  subtitle: 'O básico sólido: classes coesas, padrões de projeto e testes como ferramenta de design.',
  neonColor: 'cyan',
  lessons: [lesson11, lesson12, lesson13],
};
