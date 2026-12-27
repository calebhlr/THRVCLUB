import { Check, Lock, Play } from 'lucide-react';
import { Link } from 'react-router';
import { formatDuration } from '../../shared/rules';
import type { Course } from '../../shared/types';

export const Curriculum = ({ course, currentId }: { course: Course; currentId?: string }) => (
  <div className="grid gap-7">
    {course.modules.map((module) => (
      <section key={module.id}>
        <h3 className="mb-2 font-bold">{module.title}</h3>
        <ul className="divide-y divide-line border-y border-line">
          {module.lessons.map((lesson) => {
            const current = lesson.id === currentId;
            return (
              <li key={lesson.id}>
                <Link to={`/members/library/${course.slug}/lesson/${lesson.slug}`} aria-current={current ? 'page' : undefined} className="group flex min-h-14 items-center gap-3 py-3">
                  <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${lesson.completed ? 'bg-pink text-bg' : current ? 'bg-text text-bg' : 'bg-surface-3 text-muted'}`}>
                    {lesson.completed ? <Check className="size-4" strokeWidth={3} aria-label="Concluída" /> : lesson.locked ? <Lock className="size-3.5" aria-label="Bloqueada" /> : <Play className="size-3.5 fill-current" aria-hidden />}
                  </span>
                  <span className={`min-w-0 flex-1 transition-colors group-hover:text-pink ${current ? 'font-semibold text-pink' : lesson.locked ? 'text-muted' : ''}`}>{lesson.title}</span>
                  {lesson.isPreview && !course.enrolled && <span className="text-sm text-pink">Prévia</span>}
                  <span className="shrink-0 text-sm text-muted tabular-nums">{formatDuration(lesson.durationSeconds)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    ))}
  </div>
);
