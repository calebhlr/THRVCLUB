import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api';
import { AuthShell } from '../components/auth-shell';
import { Button, buttonClass, ErrorText, Field, Loading, useTitle } from '../components/ui';

export function InvitePage() {
  useTitle('Criar senha');
  // O token vem depois do # para não aparecer em logs de servidor.
  const [token] = useState(() => window.location.hash.slice(1));
  const [mismatch, setMismatch] = useState(false);
  const client = useQueryClient();
  const navigate = useNavigate();
  const invite = useQuery({
    queryKey: ['invite', token], queryFn: () => api<{ name: string; email: string }>('/auth/invite/check', 'POST', { token }), retry: false, staleTime: Infinity,
  });
  const accept = useMutation({
    mutationFn: (password: string) => api('/auth/invite/accept', 'POST', { token, password }),
    onSuccess: () => {
      client.clear();
      navigate('/members', { replace: true });
    },
  });
  if (invite.isPending) return <Loading />;
  if (invite.isError) return <AuthShell title="Link inválido" intro={invite.error.message}><Link to="/login" className={buttonClass('secondary')}>Ir para o login</Link></AuthShell>;
  return (
    <AuthShell title={`Olá, ${invite.data.name.split(' ')[0]}`} intro="Crie sua senha para acessar as aulas.">
      <form className="grid gap-5" onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const same = data.get('password') === data.get('confirm');
        setMismatch(!same);
        if (same) accept.mutate(String(data.get('password')));
      }}>
        <Field label="E-mail">{(p) => <input {...p} className="field text-muted" name="email" value={invite.data.email} autoComplete="username" readOnly />}</Field>
        <Field label="Senha" hint="Pelo menos 8 caracteres.">{(p) => <input {...p} className="field" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />}</Field>
        <Field label="Repita a senha">{(p) => <input {...p} className="field" name="confirm" type="password" autoComplete="new-password" required />}</Field>
        <ErrorText error={mismatch ? new Error('As senhas estão diferentes.') : accept.error} />
        <Button type="submit" disabled={accept.isPending}>{accept.isPending ? 'Salvando…' : 'Criar senha e entrar'}</Button>
      </form>
    </AuthShell>
  );
}
