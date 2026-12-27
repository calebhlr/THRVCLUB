import { computeStats } from '../../shared/rules';
import type { ModuleSummary } from '../../shared/types';

/** A trilha: cada segmento é uma aula, com largura pela duração e um respiro entre módulos. */
export function Trail({ modules, currentId, tall = false }: { modules: ModuleSummary[]; currentId?: string; tall?: boolean }) {
  const { completedCount, lessonCount } = computeStats(modules);
  return (
    <div role="img" aria-label={`${completedCount} de ${lessonCount} aulas concluídas`} className={`flex w-full gap-1.5 ${tall ? 'h-2.5' : 'h-1.5'}`}>
      {modules.map((module) => (
        <div key={module.id} className="flex min-w-0 gap-px" style={{ flexGrow: module.lessons.reduce((sum, l) => sum + Math.max(60, l.durationSeconds), 0), flexBasis: 0 }}>
          {module.lessons.map((lesson) => (
            <span
              key={lesson.id}
              className={`min-w-0 rounded-[2px] transition-colors duration-500 ${lesson.completed ? 'bg-pink' : lesson.id === currentId ? 'bg-text' : 'bg-white/20'}`}
              style={{ flexGrow: Math.max(60, lesson.durationSeconds), flexBasis: 0 }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
