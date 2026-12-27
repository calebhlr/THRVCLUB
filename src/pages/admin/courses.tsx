import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAdminCourses } from '../../api';
import { CourseForm } from '../../components/admin/course-form';
import { Button, Dialog, Loading, LoadError, Message, useTitle } from '../../components/ui';
import { STATUSES } from '../../labels';

export default function AdminCoursesPage() {
  useTitle('Admin, cursos');
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const { data, isPending, isError, error, refetch } = useAdminCourses();
  if (isPending) return <Loading />;
  if (isError) return <LoadError error={error} retry={() => void refetch()} />;
  const create = <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> Novo curso</Button>;
  return (
    <div className="shell grid gap-8 pt-10">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl font-extrabold">Cursos</h1>{data.length > 0 && create}</div>
      {data.length === 0 ? <Message title="Crie seu primeiro curso" action={create}>Ele começa como rascunho e só aparece para os alunos quando você publicar.</Message> : (
        <ul className="divide-y divide-line border-y border-line">
          {data.map((course) => (
            <li key={course.id}><Link to={`/admin/courses/${course.id}`} className="group flex items-center justify-between gap-4 py-5">
              <span className="min-w-0"><span className="block text-lg font-semibold group-hover:text-pink">{course.title}</span>
                <span className="text-sm text-muted">{course.category}. {course.lessonCount} {course.lessonCount === 1 ? 'aula' : 'aulas'}, {course.memberCount} {course.memberCount === 1 ? 'aluno' : 'alunos'}</span></span>
              <span className={`shrink-0 text-sm font-medium ${course.status === 'published' ? 'text-success' : 'text-muted'}`}>{STATUSES[course.status]}</span>
            </Link></li>
          ))}
        </ul>
      )}
      {creating && <Dialog title="Novo curso" onClose={() => setCreating(false)}><CourseForm onSaved={(id) => navigate(`/admin/courses/${id}`)} /></Dialog>}
    </div>
  );
}
