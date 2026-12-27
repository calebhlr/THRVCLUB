import { useDeferredValue } from 'react';
import { Link, useSearchParams } from 'react-router';
import { formatDuration, searchCatalog } from '../../shared/rules';
import { useCatalog } from '../api';
import { CourseCard } from '../components/course-card';
import { Loading, LoadError, Message, useTitle } from '../components/ui';

export function SearchPage() {
  useTitle('Busca');
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const term = useDeferredValue(query);
  const { data, isPending, isError, error, refetch } = useCatalog();
  if (isPending) return <Loading />;
  if (isError) return <LoadError error={error} retry={() => void refetch()} />;
  const { courses, lessons } = searchCatalog(data, term);
  return (
    <div className="shell grid gap-10 pt-10">
      <div className="grid gap-4">
        <h1 className="text-4xl font-extrabold"><label htmlFor="busca">O que você quer aprender?</label></h1>
        <input id="busca" type="search" autoFocus maxLength={100} value={query} placeholder="Curso, aula, categoria ou instrutor" className="field py-4 text-lg"
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
      </div>
      <p role="status" className="sr-only">{term.trim() && `${courses.length} cursos e ${lessons.length} aulas encontrados`}</p>
      {courses.length > 0 && <section><h2 className="mb-5 text-2xl font-bold">Cursos</h2><ul className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{courses.map((c) => <li key={c.id}><CourseCard course={c} /></li>)}</ul></section>}
      {lessons.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Aulas</h2>
          <ul className="divide-y divide-line border-y border-line">
            {lessons.slice(0, 50).map(({ course, lesson }) => (
              <li key={lesson.id}><Link to={`/members/library/${course.slug}/lesson/${lesson.slug}`} className="group flex items-center justify-between gap-4 py-4">
                <span className="min-w-0"><span className="block font-semibold group-hover:text-pink">{lesson.title}</span><span className="text-sm text-muted">{course.title}</span></span>
                <span className="shrink-0 text-sm text-muted">{formatDuration(lesson.durationSeconds)}</span>
              </Link></li>
            ))}
          </ul>
          {lessons.length > 50 && <p className="mt-4 text-sm text-muted">Mostrando 50 de {lessons.length}. Digite mais para refinar.</p>}
        </section>
      )}
      {term.trim() && courses.length + lessons.length === 0 && <Message title={`Nada encontrado para “${term.trim()}”`}>Tente uma palavra mais curta ou o nome da categoria.</Message>}
    </div>
  );
}
