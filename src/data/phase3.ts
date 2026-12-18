import type { Phase } from '../types/curriculum';
import { lesson31 } from './library/databases';
import { lesson32 } from './library/apis-messaging';
import { lesson33 } from './library/containers-cicd';

export const phase3: Phase = {
  id: 'phase-3',
  levelNumber: 3,
  title: 'Dados, Comunicação e Infraestrutura',
  subtitle: 'Onde o código encontra o mundo real: bancos, caches, filas, APIs e o caminho até produção.',
  neonColor: 'green',
  lessons: [lesson31, lesson32, lesson33],
};
