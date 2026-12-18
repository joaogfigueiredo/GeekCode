import type { Phase } from '../types/curriculum';
import { lesson41 } from './library/system-design';
import { lesson42 } from './library/distributed-styles';
import { lesson43 } from './library/observability';

export const phase4: Phase = {
  id: 'phase-4',
  levelNumber: 4,
  title: 'Sistemas Distribuídos e Escala',
  subtitle: 'Projetar para milhões de usuários: escala, resiliência entre serviços e visibilidade do que acontece em produção.',
  neonColor: 'pink',
  lessons: [lesson41, lesson42, lesson43],
};
