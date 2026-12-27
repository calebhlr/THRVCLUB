import type { ProgressState } from '../shared/rules';
import type { CourseStatus, Level } from '../shared/types';

export const LEVELS: Record<Level, string> = { all: 'Todos os níveis', beginner: 'Iniciante', intermediate: 'Intermediário', advanced: 'Avançado' };
export const STATUSES: Record<CourseStatus, string> = { draft: 'Rascunho', published: 'Publicado', archived: 'Arquivado' };
export const PROGRESS: Record<ProgressState, string> = { 'not-started': 'Não iniciado', 'in-progress': 'Em andamento', completed: 'Concluído' };
