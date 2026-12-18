import type { Phase } from '../types/curriculum';
import { lesson21 } from './library/clean-architecture';
import { lesson22 } from './library/hexagonal';
import { lesson23 } from './library/ddd-tactical';

export const phase2: Phase = {
  id: 'phase-2',
  levelNumber: 2,
  title: 'Arquitetura de Aplicação',
  subtitle: 'Separar regra de negócio de detalhe técnico: camadas, portas, adaptadores e um domínio que se protege sozinho.',
  neonColor: 'blue',
  lessons: [lesson21, lesson22, lesson23],
};
