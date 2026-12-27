import { Copy, Link2, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { normalize } from '../../../shared/rules';
import type { AdminMember } from '../../../shared/types';
import { api, useAdminAction, useAdminCourses, useAdminMembers, useMe } from '../../api';
import { Button, Dialog, ErrorText, Field, Loading, LoadError, Message, useTitle } from '../../components/ui';

type Invite = { name: string; token: string };

export default function AdminMembersPage() {
  useTitle('Admin, alunos');
  const members = useAdminMembers();
  const courses = useAdminCourses();
  const [filter, setFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [managingId, setManagingId] = useState<string | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  if (members.isPending || courses.isPending) return <Loading />;
  if (members.isError) return <LoadError error={members.error} retry={() => void members.refetch()} />;
  if (courses.isError) return <LoadError error={courses.error} retry={() => void courses.refetch()} />;

  const term = normalize(filter);
  const visible = members.data.filter((m) => normalize(`${m.name} ${m.email}`).includes(term));
  const managing = members.data.find((m) => m.id === managingId);
  return (
    <div className="shell grid gap-8 pt-10">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl font-extrabold">Alunos</h1><Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> Convidar aluno</Button></div>
      <input type="search" aria-label="Buscar aluno" placeholder="Buscar por nome ou e-mail" className="field max-w-md" value={filter} onChange={(e) => setFilter(e.target.value)} />
      {visible.length === 0 ? <Message title="Ninguém encontrado">Confira o nome ou o e-mail.</Message> : (
        <ul className="divide-y divide-line border-y border-line">
          {visible.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0"><p className="font-semibold">{m.name}{m.role === 'admin' && <span className="ml-2 text-sm font-medium text-pink">Admin</span>}</p><p className="text-sm break-all text-muted">{m.email}</p>
                <p className="text-sm text-muted">{!m.active && 'Convite pendente. '}{m.role === 'admin' ? 'Acesso a todos os cursos' : `${m.courseIds.length} ${m.courseIds.length === 1 ? 'curso liberado' : 'cursos liberados'}`}</p></div>
              <Button variant="secondary" onClick={() => setManagingId(m.id)}>Gerenciar<span className="sr-only"> {m.name}</span></Button>
            </li>
          ))}
        </ul>
      )}
      {creating && <Dialog title="Convidar aluno" onClose={() => setCreating(false)}><InviteForm onCreated={(created) => { setCreating(false); setInvite(created); }} /></Dialog>}
      {managing && <Dialog key={managing.id} title={managing.name} onClose={() => setManagingId(null)}>
        <ManageMember member={managing} courses={courses.data} onInvite={(created) => { setManagingId(null); setInvite(created); }} onDeleted={() => setManagingId(null)} />
      </Dialog>}
      {invite && <Dialog title="Link de acesso" onClose={() => setInvite(null)}><InviteLink invite={invite} /></Dialog>}
    </div>
  );
}

function InviteForm({ onCreated }: { onCreated: (invite: Invite) => void }) {
  const create = useAdminAction((body: { name: string; email: string }) => api<{ id: string; inviteToken: string }>('/admin/members', 'POST', body));
  return (
    <form className="grid gap-5" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const body = { name: String(f.get('name')), email: String(f.get('email')) };
      create.mutate(body, { onSuccess: ({ inviteToken }) => onCreated({ name: body.name, token: inviteToken }) });
    }}>
      <Field label="Nome">{(p) => <input {...p} className="field" name="name" maxLength={80} autoComplete="off" required />}</Field>
      <Field label="E-mail">{(p) => <input {...p} className="field" name="email" type="email" autoComplete="off" required />}</Field>
      <ErrorText error={create.error} />
      <div><Button type="submit" disabled={create.isPending}>Criar convite</Button></div>
    </form>
  );
}

function InviteLink({ invite }: { invite: Invite }) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/invite#${invite.token}`;
  return (
    <div className="grid gap-5">
      <p className="text-muted">Envie este link para {invite.name}. Ele vale por 7 dias, funciona uma vez e não aparece de novo aqui.</p>
      <input aria-label="Link de acesso" className="field" readOnly value={url} onFocus={(e) => e.target.select()} />
      <div className="flex items-center gap-4"><Button onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true))}><Copy className="size-4" aria-hidden /> Copiar link</Button><span role="status" className="text-sm text-success">{copied && 'Link copiado'}</span></div>
    </div>
  );
}

function ManageMember({ member, courses, onInvite, onDeleted }: {
  member: AdminMember; courses: { id: string; title: string }[]; onInvite: (invite: Invite) => void; onDeleted: () => void;
}) {
  const me = useMe();
  const isMe = me.data?.id === member.id;
  const [courseIds, setCourseIds] = useState(member.courseIds);
  const enroll = useAdminAction(({ courseId, enrolled }: { courseId: string; enrolled: boolean }) => api(`/admin/members/${member.id}/courses/${courseId}`, 'PUT', { enrolled }));
  const toggle = (courseId: string, enrolled: boolean) => {
    const previous = courseIds;
    setCourseIds(enrolled ? [...previous, courseId] : previous.filter((id) => id !== courseId));
    enroll.mutate({ courseId, enrolled }, { onError: () => setCourseIds(previous) });
  };
  const role = useAdminAction((next: 'member' | 'admin') => api(`/admin/members/${member.id}/role`, 'PUT', { role: next }));
  const link = useAdminAction(() => api<{ inviteToken: string }>(`/admin/members/${member.id}/invite`, 'POST'));
  const remove = useAdminAction(() => api(`/admin/members/${member.id}`, 'DELETE'));
  return (
    <div className="grid gap-7">
      {member.role === 'admin' ? <p className="text-muted">Admins têm acesso a todos os cursos e ao painel.</p> : (
        <fieldset><legend className="mb-2 font-bold">Cursos liberados</legend>
          {courses.length === 0 && <p className="text-muted">Crie um curso primeiro.</p>}
          {courses.map((course) => (
            <label key={course.id} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 shrink-0 accent-pink" disabled={enroll.isPending} checked={courseIds.includes(course.id)} onChange={(e) => toggle(course.id, e.target.checked)} /> {course.title}
            </label>
          ))}
        </fieldset>
      )}
      <ErrorText error={enroll.error ?? role.error ?? link.error ?? remove.error} />
      <div className="flex flex-wrap gap-3 border-t border-line pt-5">
        <Button variant="secondary" disabled={link.isPending} onClick={() => link.mutate(undefined, { onSuccess: ({ inviteToken }) => onInvite({ name: member.name, token: inviteToken }) })}><Link2 className="size-4" aria-hidden /> {member.active ? 'Link para trocar a senha' : 'Novo link de convite'}</Button>
        {!isMe && <>
          <Button variant="secondary" disabled={role.isPending} onClick={() => {
            const next = member.role === 'admin' ? 'member' : 'admin';
            if (next === 'member' || window.confirm(`Tornar ${member.name} admin? Essa pessoa poderá editar cursos e gerenciar todos os alunos.`)) role.mutate(next);
          }}>{member.role === 'admin' ? 'Remover admin' : 'Tornar admin'}</Button>
          <Button variant="danger" disabled={remove.isPending} onClick={() => { if (window.confirm(`Excluir ${member.name}? O acesso e o progresso serão apagados. Não dá para desfazer.`)) remove.mutate(undefined, { onSuccess: onDeleted }); }}><Trash2 className="size-4" aria-hidden /> Excluir</Button>
        </>}
      </div>
    </div>
  );
}
