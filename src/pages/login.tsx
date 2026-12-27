import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { api, useMe } from '../api';
import { AuthShell } from '../components/auth-shell';
import { Button, ErrorText, Field, useTitle } from '../components/ui';

/** Só aceita caminho deste site, para o link de login não virar redirecionamento para fora. */
export function safeNext(next: string | null): string {
  if (!next) return '/members';
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin && /^\/(members|admin)(\/|$)/.test(url.pathname) ? url.pathname + url.search : '/members';
  } catch {
    return '/members';
  }
}

export function LoginPage() {
  useTitle('Entrar');
  const me = useMe();
  const client = useQueryClient();
  const navigate = useNavigate();
  const next = safeNext(useSearchParams()[0].get('next'));
  const login = useMutation({
    mutationFn: (body: { email: string; password: string }) => api('/auth/login', 'POST', body),
    onSuccess: async () => {
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
      await client.invalidateQueries({ queryKey: ['me'] });
      navigate(next, { replace: true });
    },
  });
  if (me.data) return <Navigate to={next} replace />;
  return (
    <AuthShell title="Entrar" intro="Use o e-mail em que você recebeu o convite.">
      <form className="grid gap-5" onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        login.mutate({ email: String(data.get('email')), password: String(data.get('password')) });
      }}>
        <Field label="E-mail">{(p) => <input {...p} className="field" name="email" type="email" autoComplete="username" required />}</Field>
        <Field label="Senha">{(p) => <input {...p} className="field" name="password" type="password" autoComplete="current-password" required />}</Field>
        <ErrorText error={login.error} />
        <Button type="submit" disabled={login.isPending}>{login.isPending ? 'Entrando…' : 'Entrar'}</Button>
      </form>
      <p className="text-sm text-muted">Esqueceu a senha? Peça um novo link de acesso a quem te convidou.</p>
    </AuthShell>
  );
}
