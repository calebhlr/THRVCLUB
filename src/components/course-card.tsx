import { Check, Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { computeStats, formatDuration } from '../../shared/rules';
import type { Course } from '../../shared/types';
import { Cover } from './cover';
import { Trail } from './trail';

export function CourseCard({ course }: { course: Course }) {
  const stats = computeStats(course.modules);
  return (
    <Link to={`/members/library/${course.slug}`} className="group block">
      <div className="relative overflow-hidden rounded-xl border border-line transition-colors group-hover:border-pink">
        <Cover title={course.title} category={course.category} url={course.coverUrl} />
        {course.isNew && <span className="absolute top-3 right-3 rounded-md bg-pink px-2 py-0.5 text-sm font-bold text-bg">Novo</span>}
      </div>
      <h3 className={course.coverUrl ? 'mt-3 font-semibold' : 'sr-only'}>{course.title}</h3>
      {course.enrolled && stats.lessonCount > 0 ? (
        <div className="mt-3 grid gap-1.5">
          <Trail modules={course.modules} />
          <p className="flex items-center gap-1.5 text-sm text-muted">
            {stats.percent === 100 ? <><Check className="size-4 text-success" /> Concluído</> : `${stats.completedCount} de ${stats.lessonCount} aulas`}
          </p>
        </div>
      ) : (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
          {!course.enrolled && <Lock className="size-3.5" aria-label="Não liberado" />}
          {stats.lessonCount} {stats.lessonCount === 1 ? 'aula' : 'aulas'}, {formatDuration(stats.durationSeconds)}
        </p>
      )}
    </Link>
  );
}

/** Fileira horizontal, no estilo de catálogo de streaming. */
export const Row = ({ title, courses, action }: { title: string; courses: Course[]; action?: ReactNode }) =>
  courses.length > 0 && (
    <section className="grid gap-4">
      <div className="shell flex items-baseline justify-between gap-4"><h2 className="text-xl font-bold sm:text-2xl">{title}</h2>{action}</div>
      <ul className="no-scrollbar mx-auto flex w-full max-w-[80rem] snap-x gap-4 overflow-x-auto scroll-px-[clamp(1rem,4vw,2.5rem)] px-[clamp(1rem,4vw,2.5rem)] py-1">
        {courses.map((course) => <li key={course.id} className="w-[min(78vw,19rem)] shrink-0 snap-start"><CourseCard course={course} /></li>)}
      </ul>
    </section>
  );
