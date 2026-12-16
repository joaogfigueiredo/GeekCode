import type { Phase } from '../types/curriculum';
import { lesson41 } from './phase4/lesson-4-1';
import { lesson42 } from './phase4/lesson-4-2';
import { lesson43 } from './phase4/lesson-4-3';

export const phase4: Phase = {
  id: 'phase-4',
  levelNumber: 4,
  title: 'Sistemas Distribuídos e Escala',
  subtitle: 'Projetar para milhões de usuários: escala, resiliência entre serviços e visibilidade do que acontece em produção.',
  neonColor: 'pink',
  lessons: [lesson41, lesson42, lesson43],
};
