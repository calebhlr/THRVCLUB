import { Lock, Play, RotateCcw } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { computeStats, flattenLessons, formatDuration, getProgressState, getResumeLesson } from '../../shared/rules';
import { useCatalog } from '../api';
import { Cover } from '../components/cover';
import { Curriculum } from '../components/curriculum';
import { Trail } from '../components/trail';
import { buttonClass, Loading, LoadError, useTitle } from '../components/ui';
import { LEVELS } from '../labels';
import { NotFoundPage } from './not-found';

export function CoursePage() {
  const { courseSlug } = useParams();
  const { data, isPending, isError, error, refetch } = useCatalog();
  const course = data?.find((c) => c.slug === courseSlug);
  useTitle(course?.title ?? 'Curso');
  if (isPending) return <Loading />;
  if (isError) return <LoadError error={error} retry={() => void refetch()} />;
  if (!course) return <NotFoundPage what="Curso não encontrado" />;

  const lessons = flattenLessons(course.modules);
  const stats = computeStats(course.modules);
  const state = getProgressState(course);
  const lesson = getResumeLesson(lessons, course.lastLessonId) ?? lessons.find((l) => !l.locked);
  const label = !course.enrolled ? 'Ver aula de prévia' : { 'not-started': 'Começar o curso', 'in-progress': 'Continuar', completed: 'Rever o curso' }[state];
  return (
    <article>
      <header className="border-b border-line bg-surface-1">
        <div className={`shell grid gap-8 py-8 sm:py-12 ${course.coverUrl ? 'lg:grid-cols-[1.15fr_1fr] lg:gap-14' : 'lg:grid-cols-[minmax(0,48rem)]'}`}>
          {course.coverUrl && <Cover title={course.title} category={course.category} url={course.coverUrl} className="rounded-2xl lg:order-2" />}
          <div className="grid content-center gap-5">
            <h1 className="text-3xl leading-tight font-extrabold sm:text-5xl">{course.title}</h1>
            <p className="max-w-prose text-lg text-muted">{course.summary}</p>
            {course.enrolled ? (
              <div className="grid gap-2"><Trail modules={course.modules} tall /><p className="text-sm text-muted">{stats.completedCount} de {stats.lessonCount} aulas concluídas</p></div>
            ) : (
              <p className="flex items-start gap-2 font-medium"><Lock className="mt-1 size-4 shrink-0 text-pink" aria-hidden /> Este curso ainda não está liberado para você.</p>
            )}
            {lesson && (
              <div><Link to={`/members/library/${course.slug}/lesson/${lesson.slug}`} className={buttonClass('primary', 'px-7')}>
                {state === 'completed' ? <RotateCcw className="size-4" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}{label}
              </Link></div>
            )}
          </div>
        </div>
      </header>
      <div className="shell grid gap-12 pt-10 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
        <section><h2 className="mb-6 text-2xl font-bold">Aulas</h2><Curriculum course={course} /></section>
        <aside className="grid content-start gap-8">
          {course.description && <section><h2 className="mb-3 text-xl font-bold">Sobre o curso</h2><p className="max-w-prose whitespace-pre-line text-muted">{course.description}</p></section>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-muted [&_dd]:text-text">
            <dt>Instrutor</dt><dd>{course.instructor}</dd>
            <dt>Nível</dt><dd>{LEVELS[course.level]}</dd>
            <dt>Duração</dt><dd>{formatDuration(stats.durationSeconds)}</dd>
            <dt>Categoria</dt><dd><Link className="hover:text-pink" to={`/members/library?category=${encodeURIComponent(course.category)}`}>{course.category}</Link></dd>
          </dl>
        </aside>
      </div>
    </article>
  );
}
