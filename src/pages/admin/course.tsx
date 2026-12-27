import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { formatDuration } from '../../../shared/rules';
import type { AdminLesson, AdminModule, CourseStatus } from '../../../shared/types';
import { api, ApiError, useAdminAction, useAdminCourse } from '../../api';
import { CourseForm } from '../../components/admin/course-form';
import { LessonForm } from '../../components/admin/lesson-form';
import { Button, Dialog, ErrorText, Field, IconButton, Loading, LoadError, useTitle } from '../../components/ui';
import { STATUSES } from '../../labels';
import { NotFoundPage } from '../not-found';

type Editing = { type: 'module'; module?: AdminModule } | { type: 'lesson'; moduleId: string; lesson?: AdminLesson };

export default function AdminCoursePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data: course, isPending, isError, error, refetch } = useAdminCourse(id);
  const [editing, setEditing] = useState<Editing | null>(null);
  const run = useAdminAction(({ path, method, body }: { path: string; method: string; body?: unknown }) => api(path, method, body));
  useTitle(course?.title ?? 'Curso');
  if (isPending) return <Loading />;
  if (isError) return error instanceof ApiError && error.status === 404 ? <NotFoundPage what="Curso não encontrado" /> : <LoadError error={error} retry={() => void refetch()} />;

  const setStatus = (status: CourseStatus) => run.mutate({ path: `/admin/courses/${id}/status`, method: 'PUT', body: { status } });
  const move = (path: string, direction: 'up' | 'down') => run.mutate({ path: `${path}/move`, method: 'POST', body: { direction } });
  const remove = (path: string, question: string, after?: () => void) => {
    if (window.confirm(question)) run.mutate({ path, method: 'DELETE' }, after ? { onSuccess: after } : {});
  };
  const close = () => setEditing(null);

  return (
    <div className="shell grid gap-8 pt-6">
      <header className="grid gap-3">
        <Link to="/admin" className="inline-flex min-h-11 w-fit items-center gap-2 font-medium text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden /> Cursos</Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><h1 className="text-3xl font-extrabold sm:text-4xl">{course.title}</h1><p className={`mt-1 font-medium ${course.status === 'published' ? 'text-success' : 'text-muted'}`}>{STATUSES[course.status]}</p></div>
          <div className="flex flex-wrap gap-3">
            {course.status === 'published'
              ? <Button variant="secondary" disabled={run.isPending} onClick={() => setStatus('archived')}>Arquivar</Button>
              : <><Button variant="danger" disabled={run.isPending} onClick={() => remove(`/admin/courses/${id}`, `Excluir "${course.title}"? As aulas e o progresso dos alunos neste curso serão apagados. Não dá para desfazer.`, () => navigate('/admin'))}>Excluir</Button>
                <Button disabled={run.isPending} onClick={() => setStatus('published')}>Publicar</Button></>}
          </div>
        </div>
        <ErrorText error={run.error} />
      </header>
      <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
        <section className="grid content-start gap-8">
          <h2 className="text-2xl font-bold">Conteúdo</h2>
          {course.modules.length === 0 && <p className="text-muted">Crie um módulo para começar a adicionar aulas.</p>}
          {course.modules.map((module, m) => (
            <section key={module.id} aria-label={module.title}>
              <div className="flex items-center gap-1 border-b border-line pb-1">
                <h3 className="min-w-0 flex-1 text-lg font-bold">{module.title}</h3>
                <IconButton label="Subir módulo" disabled={m === 0 || run.isPending} onClick={() => move(`/admin/modules/${module.id}`, 'up')}><ArrowUp className="size-4" /></IconButton>
                <IconButton label="Descer módulo" disabled={m === course.modules.length - 1 || run.isPending} onClick={() => move(`/admin/modules/${module.id}`, 'down')}><ArrowDown className="size-4" /></IconButton>
                <IconButton label="Editar módulo" onClick={() => setEditing({ type: 'module', module })}><Pencil className="size-4" /></IconButton>
                {module.lessons.length === 0 && <IconButton label="Excluir módulo" onClick={() => remove(`/admin/modules/${module.id}`, `Excluir o módulo "${module.title}"?`)}><Trash2 className="size-4" /></IconButton>}
              </div>
              <ul className="divide-y divide-line">
                {module.lessons.map((lesson, l) => (
                  <li key={lesson.id} className="flex flex-wrap items-center justify-end gap-x-1 py-2">
                    <div className="min-w-48 flex-1 py-1"><p className="font-medium">{lesson.title}</p>
                      <p className="text-sm text-muted">{formatDuration(lesson.durationSeconds)}{lesson.isPreview && ', prévia'}{!lesson.video && <span className="text-danger">, sem vídeo</span>}</p></div>
                    <div className="flex">
                      <IconButton label="Subir aula" disabled={l === 0 || run.isPending} onClick={() => move(`/admin/lessons/${lesson.id}`, 'up')}><ArrowUp className="size-4" /></IconButton>
                      <IconButton label="Descer aula" disabled={l === module.lessons.length - 1 || run.isPending} onClick={() => move(`/admin/lessons/${lesson.id}`, 'down')}><ArrowDown className="size-4" /></IconButton>
                      <IconButton label="Editar aula" onClick={() => setEditing({ type: 'lesson', moduleId: module.id, lesson })}><Pencil className="size-4" /></IconButton>
                      <IconButton label="Excluir aula" onClick={() => remove(`/admin/lessons/${lesson.id}`, `Excluir a aula "${lesson.title}"? O progresso dos alunos nela será apagado.`)}><Trash2 className="size-4" /></IconButton>
                    </div>
                  </li>
                ))}
              </ul>
              <Button variant="ghost" className="mt-1 -ml-3 px-3 text-pink" onClick={() => setEditing({ type: 'lesson', moduleId: module.id })}><Plus className="size-4" aria-hidden /> Adicionar aula</Button>
            </section>
          ))}
          <div><Button variant="secondary" onClick={() => setEditing({ type: 'module' })}><Plus className="size-4" aria-hidden /> Novo módulo</Button></div>
        </section>
        <section><h2 className="mb-6 text-2xl font-bold">Dados do curso</h2><CourseForm key={course.id} course={course} /></section>
      </div>
      {editing?.type === 'module' && <Dialog title={editing.module ? 'Editar módulo' : 'Novo módulo'} onClose={close}><ModuleForm courseId={id} {...(editing.module ? { module: editing.module } : {})} onSaved={close} /></Dialog>}
      {editing?.type === 'lesson' && <Dialog title={editing.lesson ? 'Editar aula' : 'Nova aula'} onClose={close}><LessonForm moduleId={editing.moduleId} {...(editing.lesson ? { lesson: editing.lesson } : {})} onSaved={close} /></Dialog>}
    </div>
  );
}

function ModuleForm({ courseId, module, onSaved }: { courseId: string; module?: AdminModule; onSaved: () => void }) {
  const save = useAdminAction<string, unknown>((title) => module ? api(`/admin/modules/${module.id}`, 'PUT', { title }) : api<{ id: string }>(`/admin/courses/${courseId}/modules`, 'POST', { title }));
  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); save.mutate(String(new FormData(e.currentTarget).get('title')), { onSuccess: onSaved }); }}>
      <Field label="Título">{(p) => <input {...p} className="field" name="title" defaultValue={module?.title} maxLength={120} required />}</Field>
      <ErrorText error={save.error} />
      <div><Button type="submit" disabled={save.isPending}>{module ? 'Salvar módulo' : 'Criar módulo'}</Button></div>
    </form>
  );
}
