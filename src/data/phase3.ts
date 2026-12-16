import type { Phase } from '../types/curriculum';
import { lesson31 } from './phase3/lesson-3-1';
import { lesson32 } from './phase3/lesson-3-2';
import { lesson33 } from './phase3/lesson-3-3';

export const phase3: Phase = {
  id: 'phase-3',
  levelNumber: 3,
  title: 'Dados, Comunicação e Infraestrutura',
  subtitle: 'Onde o código encontra o mundo real: bancos, caches, filas, APIs e o caminho até produção.',
  neonColor: 'green',
  lessons: [lesson31, lesson32, lesson33],
};
