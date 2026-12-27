import { Link } from 'react-router';
import { computeStats, getProgressState } from '../../shared/rules';
import type { Course } from '../../shared/types';
import { useCatalog, useMe } from '../api';
import { Trail } from '../components/trail';
import { buttonClass, Loading, LoadError, Message, useTitle } from '../components/ui';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' });

const List = ({ title, courses }: { title: string; courses: Course[] }) => courses.length > 0 && (
  <section>
    <h2 className="mb-2 text-2xl font-bold">{title}</h2>
    <ul className="divide-y divide-line border-y border-line">
      {courses.map((course) => {
        const stats = computeStats(course.modules);
        return (
          <li key={course.id}><Link to={`/members/library/${course.slug}`} className="group grid gap-3 py-5 sm:grid-cols-[1fr_1fr] sm:items-center sm:gap-8">
            <span><span className="block text-lg font-semibold group-hover:text-pink">{course.title}</span>
              {course.lastViewedAt && <span className="text-sm text-muted">Última atividade em {dateFormat.format(course.lastViewedAt)}</span>}</span>
            <span className="grid gap-1.5"><Trail modules={course.modules} /><span className="text-sm text-muted">{stats.completedCount} de {stats.lessonCount} aulas, {stats.percent}%</span></span>
          </Link></li>
        );
      })}
    </ul>
  </section>
);

export function ProfilePage() {
  useTitle('Perfil');
  const me = useMe();
  const { data, isPending, isError, error, refetch } = useCatalog();
  if (isPending) return <Loading />;
  if (isError) return <LoadError error={error} retry={() => void refetch()} />;
  const by = (state: string) => data.filter((c) => getProgressState(c) === state).sort((a, b) => (b.lastViewedAt ?? 0) - (a.lastViewedAt ?? 0));
  const active = by('in-progress');
  const completed = by('completed');
  const lessonsDone = data.reduce((sum, c) => sum + computeStats(c.modules).completedCount, 0);
  return (
    <div className="shell grid gap-12 pt-10">
      <header className="grid gap-1">
        <h1 className="text-4xl font-extrabold">{me.data?.name}</h1>
        <p className="text-muted">{me.data?.email}</p>
        <p className="mt-4 text-lg">{lessonsDone === 0 ? 'Você ainda não concluiu nenhuma aula.' : `Você concluiu ${lessonsDone} ${lessonsDone === 1 ? 'aula' : 'aulas'}${completed.length ? ` e ${completed.length} ${completed.length === 1 ? 'curso' : 'cursos'}` : ''}.`}</p>
      </header>
      <List title="Em andamento" courses={active} />
      <List title="Concluídos" courses={completed} />
      {active.length + completed.length === 0 && <Message title="Comece por um curso" action={<Link to="/members/library" className={buttonClass()}>Abrir a biblioteca</Link>}>Seu progresso aparece aqui assim que você abrir a primeira aula.</Message>}
    </div>
  );
}
