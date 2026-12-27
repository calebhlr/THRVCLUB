import { Play } from 'lucide-react';
import { Link } from 'react-router';
import { computeStats, flattenLessons, formatDuration, getProgressState, getResumeLesson } from '../../shared/rules';
import type { Course } from '../../shared/types';
import { useCatalog, useMe } from '../api';
import { Row } from '../components/course-card';
import { Cover } from '../components/cover';
import { Trail } from '../components/trail';
import { buttonClass, Loading, LoadError, Message, useTitle } from '../components/ui';

function Hero({ course }: { course: Course }) {
  const lesson = getResumeLesson(flattenLessons(course.modules), course.lastLessonId);
  const stats = computeStats(course.modules);
  const state = getProgressState(course);
  const started = state === 'in-progress';
  return (
    <section className="border-b border-line bg-surface-1">
      <div className="shell grid items-center gap-8 py-8 sm:py-12 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <Cover title={course.title} category={course.category} url={course.coverUrl} className="rounded-2xl lg:order-2" />
        <div className="grid gap-5">
          <h1 className="text-3xl leading-tight font-extrabold sm:text-5xl">{started && lesson ? lesson.title : course.title}</h1>
          <p className="max-w-prose text-lg text-muted">{started ? `Próxima aula de ${course.title}` : course.summary}</p>
          {course.enrolled && (
            <div className="grid gap-2">
              <Trail modules={course.modules} tall {...(lesson ? { currentId: lesson.id } : {})} />
              <p className="text-sm text-muted">{stats.completedCount} de {stats.lessonCount} aulas concluídas</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {lesson && (
              <Link to={`/members/library/${course.slug}/lesson/${lesson.slug}`} className={buttonClass('primary', 'px-7')}>
                <Play className="size-4 fill-current" aria-hidden />{started ? 'Continuar' : course.enrolled ? 'Começar' : 'Ver aula de prévia'}
              </Link>
            )}
            <Link to={`/members/library/${course.slug}`} className={buttonClass('ghost')}>Ver o curso</Link>
            {lesson && <span className="text-sm text-muted">{formatDuration(lesson.durationSeconds)}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  useTitle('Início');
  const me = useMe();
  const { data: courses, isPending, isError, error, refetch } = useCatalog();
  if (isPending) return <Loading />;
  if (isError) return <LoadError error={error} retry={() => void refetch()} />;
  if (courses.length === 0) {
    return (
      <div className="shell">
        <Message title="As aulas chegam em breve" action={me.data?.role === 'admin' && <Link to="/admin" className={buttonClass()}>Criar o primeiro curso</Link>}>
          Ainda não há cursos publicados.
        </Message>
      </div>
    );
  }
  const active = courses.filter((c) => c.enrolled && getProgressState(c) === 'in-progress').sort((a, b) => (b.lastViewedAt ?? 0) - (a.lastViewedAt ?? 0));
  const mine = courses.filter((c) => c.enrolled);
  const fresh = mine.filter((c) => getProgressState(c) === 'not-started');
  const hero = active[0] ?? fresh[0] ?? courses.find((c) => c.isFeatured) ?? courses[0]!;
  const categories = [...new Set(courses.map((c) => c.category))];
  return (
    <div className="grid gap-12">
      <Hero course={hero} />
      {/* Admin tem acesso a tudo; "Meus cursos" repetiria o catálogo inteiro. */}
      {me.data?.role !== 'admin' && <Row title="Meus cursos" courses={mine} action={<Link to="/members/profile" className="font-medium text-pink hover:text-pink-hover">Ver progresso</Link>} />}
      <Row title="Novidades" courses={courses.filter((c) => c.isNew)} />
      {categories.map((category) => <Row key={category} title={category} courses={courses.filter((c) => c.category === category)} />)}
    </div>
  );
}
