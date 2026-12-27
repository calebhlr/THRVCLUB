import { useSearchParams } from 'react-router';
import { getProgressState, type ProgressState } from '../../shared/rules';
import type { Level } from '../../shared/types';
import { useCatalog } from '../api';
import { CourseCard } from '../components/course-card';
import { Button, Loading, LoadError, Message, useTitle } from '../components/ui';
import { LEVELS, PROGRESS } from '../labels';

export function LibraryPage() {
  useTitle('Biblioteca');
  const [params, setParams] = useSearchParams();
  const { data, isPending, isError, error, refetch } = useCatalog();
  if (isPending) return <Loading />;
  if (isError) return <LoadError error={error} retry={() => void refetch()} />;

  const category = params.get('category') ?? '';
  const level = params.get('level') ?? '';
  const progress = params.get('progress') ?? '';
  const courses = data.filter((c) =>
    (!category || c.category === category) && (!level || c.level === level)
    && (!progress || (progress === 'enrolled' ? c.enrolled : getProgressState(c) === progress)));
  const set = (key: string, value: string) => setParams((old) => {
    const next = new URLSearchParams(old);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  const filters: { key: string; label: string; value: string; options: [string, string][] }[] = [
    { key: 'category', label: 'Categoria', value: category, options: [...new Set(data.map((c) => c.category))].sort().map((c) => [c, c]) },
    { key: 'level', label: 'Nível', value: level, options: (Object.keys(LEVELS) as Level[]).filter((l) => data.some((c) => c.level === l)).map((l) => [l, LEVELS[l]]) },
    { key: 'progress', label: 'Situação', value: progress, options: [['enrolled', 'Liberados para mim'], ...(Object.entries(PROGRESS) as [ProgressState, string][])] },
  ];
  return (
    <div className="shell grid gap-8 pt-10">
      <h1 className="text-4xl font-extrabold">Biblioteca</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        {filters.map((f) => (
          <label key={f.key} className="grid gap-1.5 text-sm font-medium">{f.label}
            <select className="field" value={f.value} onChange={(e) => set(f.key, e.target.value)}>
              <option value="">Tudo</option>
              {f.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        ))}
      </div>
      {courses.length > 0 ? (
        <ul className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{courses.map((c) => <li key={c.id}><CourseCard course={c} /></li>)}</ul>
      ) : data.length === 0 ? (
        <Message title="As aulas chegam em breve">Ainda não há cursos publicados.</Message>
      ) : (
        <Message title="Nenhum curso com esses filtros" action={<Button variant="secondary" onClick={() => setParams({}, { replace: true })}>Limpar filtros</Button>}>Tente outra combinação.</Message>
      )}
    </div>
  );
}
