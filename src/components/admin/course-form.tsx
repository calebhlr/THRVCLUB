import type { AdminCourse } from '../../../shared/types';
import { api, useAdminAction } from '../../api';
import { LEVELS } from '../../labels';
import { Button, ErrorText, Field } from '../ui';

export function CourseForm({ course, onSaved }: { course?: AdminCourse; onSaved?: (id: string) => void }) {
  const save = useAdminAction((body: Record<string, unknown>) =>
    course ? api(`/admin/courses/${course.id}`, 'PUT', body).then(() => ({ id: course.id })) : api<{ id: string }>('/admin/courses', 'POST', body));
  return (
    <form className="grid gap-5" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      save.mutate({ ...Object.fromEntries(f), isNew: f.has('isNew'), isFeatured: f.has('isFeatured') }, { onSuccess: ({ id }) => onSaved?.(id) });
    }}>
      <Field label="Título">{(p) => <input {...p} className="field" name="title" defaultValue={course?.title} maxLength={120} required />}</Field>
      <Field label="Resumo" hint="Uma frase. Aparece no card e na página inicial.">{(p) => <textarea {...p} className="field" name="summary" rows={2} defaultValue={course?.summary} maxLength={200} required />}</Field>
      <Field label="Descrição">{(p) => <textarea {...p} className="field" name="description" rows={5} defaultValue={course?.description} maxLength={5000} />}</Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Categoria">{(p) => <input {...p} className="field" name="category" defaultValue={course?.category} maxLength={40} required />}</Field>
        <Field label="Nível">{(p) => <select {...p} className="field" name="level" defaultValue={course?.level ?? 'all'}>{Object.entries(LEVELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}</Field>
      </div>
      <Field label="Instrutor">{(p) => <input {...p} className="field" name="instructor" defaultValue={course?.instructor} maxLength={80} required />}</Field>
      <Field label="Link da capa (opcional)" hint="Imagem 16:9 em https. Sem ela, o título vira a capa.">{(p) => <input {...p} className="field" name="coverUrl" type="url" defaultValue={course?.coverUrl ?? ''} />}</Field>
      <div className="flex flex-wrap gap-x-8 gap-y-2">
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="isNew" defaultChecked={course?.isNew} className="size-5 accent-pink" /> Marcar como novo</label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="isFeatured" defaultChecked={course?.isFeatured} className="size-5 accent-pink" /> Destacar</label>
      </div>
      <ErrorText error={save.error} />
      <div className="flex items-center gap-4"><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Salvando…' : course ? 'Salvar curso' : 'Criar curso'}</Button>
        <span role="status" className="text-sm text-success">{course && save.isSuccess && !save.isPending && 'Curso salvo'}</span></div>
    </form>
  );
}
