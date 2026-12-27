import { useState } from 'react';
import type { AdminLesson } from '../../../shared/types';
import { buildEmbedUrl, parseVideoInput, videoToInput } from '../../../shared/video';
import { api, useAdminAction } from '../../api';
import { Button, ErrorText, Field } from '../ui';

export function LessonForm({ moduleId, lesson, onSaved }: { moduleId: string; lesson?: AdminLesson; onSaved: () => void }) {
  const [video, setVideo] = useState(videoToInput(lesson?.video ?? null));
  const parsed = parseVideoInput(video);
  const save = useAdminAction<unknown, unknown>((body) => lesson ? api(`/admin/lessons/${lesson.id}`, 'PUT', body) : api<unknown>(`/admin/modules/${moduleId}/lessons`, 'POST', body));
  return (
    <form className="grid gap-5" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      save.mutate({
        title: f.get('title'), description: f.get('description'), isPreview: f.has('isPreview'), video,
        durationSeconds: Number(f.get('minutes') || 0) * 60 + Number(f.get('seconds') || 0),
      }, { onSuccess: onSaved });
    }}>
      <Field label="Título">{(p) => <input {...p} className="field" name="title" defaultValue={lesson?.title} maxLength={120} required />}</Field>
      <Field label="Vídeo" hint="Cole o link do YouTube ou do VK. Se o vídeo do VK for restrito, cole o código de incorporação dele.">
        {(p) => <textarea {...p} className="field break-all" rows={2} value={video} maxLength={2000} onChange={(e) => setVideo(e.target.value)} />}
      </Field>
      {video.trim() && (parsed
        ? <iframe title="Pré-visualização do vídeo" src={buildEmbedUrl(parsed)} className="aspect-video w-full rounded-lg bg-black" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        : <p className="text-sm text-danger">Não reconheci este link.</p>)}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Minutos">{(p) => <input {...p} className="field" name="minutes" type="number" min={0} max={1440} defaultValue={lesson ? Math.floor(lesson.durationSeconds / 60) : ''} required />}</Field>
        <Field label="Segundos">{(p) => <input {...p} className="field" name="seconds" type="number" min={0} max={59} defaultValue={lesson ? lesson.durationSeconds % 60 : 0} />}</Field>
      </div>
      <Field label="Descrição">{(p) => <textarea {...p} className="field" name="description" rows={4} defaultValue={lesson?.description} maxLength={5000} />}</Field>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="isPreview" defaultChecked={lesson?.isPreview} className="size-5 shrink-0 accent-pink" /> Prévia: qualquer aluno logado assiste</label>
      <ErrorText error={save.error} />
      <div><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Salvando…' : lesson ? 'Salvar aula' : 'Adicionar aula'}</Button></div>
    </form>
  );
}
