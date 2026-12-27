import { useQueryClient } from '@tanstack/react-query';
import { LogOut, Menu, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { api, useMe } from '../api';
import { IconButton, Loading, LoadError, Wordmark } from './ui';

const links = [
  { to: '/members', label: 'Início', end: true },
  { to: '/members/library', label: 'Biblioteca' },
  { to: '/members/profile', label: 'Perfil' },
];
const adminLinks = [{ to: '/admin', label: 'Cursos', end: true }, { to: '/admin/members', label: 'Alunos' }];

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center rounded-full px-3.5 font-medium transition-colors ${isActive ? 'text-pink' : 'text-muted hover:text-text'}`;

export function Layout({ admin = false }: { admin?: boolean }) {
  const me = useMe();
  const location = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (me.isPending) return <Loading />;
  if (me.isError) return <LoadError error={me.error} retry={() => void me.refetch()} />;
  if (!me.data) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (admin && me.data.role !== 'admin') return <Navigate to="/members" replace />;

  const logout = async () => {
    await api('/auth/logout', 'POST');
    client.clear();
    navigate('/login', { replace: true });
  };
  const items = admin ? adminLinks : links;
  const extra = me.data.role === 'admin' && <Link to={admin ? '/members' : '/admin'} className={navClass({ isActive: false })}>{admin ? 'Ver como aluno' : 'Admin'}</Link>;
  const nav = (
    <>
      {items.map(({ label, ...item }) => <NavLink key={item.to} {...item} className={navClass}>{label}</NavLink>)}
      {extra}
      <button type="button" onClick={() => void logout()} className={`${navClass({ isActive: false })} gap-2`}><LogOut className="size-4" /> Sair</button>
    </>
  );

  return (
    <div className="flex min-h-dvh flex-col" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-pink focus:px-4 focus:py-2 focus:text-bg">Ir para o conteúdo</a>
      <header className="sticky top-0 z-30 border-b border-line bg-bg">
        <div className="shell flex h-16 items-center justify-between gap-4">
          <div className="flex items-baseline gap-2"><Wordmark to={admin ? '/admin' : '/members'} />{admin && <span className="text-sm text-muted">Admin</span>}</div>
          <div className="flex items-center">
            <nav aria-label="Principal" className="hidden items-center md:flex">{nav}</nav>
            {!admin && <Link to="/members/search" aria-label="Buscar" title="Buscar" className="flex size-11 items-center justify-center rounded-full text-muted hover:text-text"><Search className="size-5" /></Link>}
            <IconButton label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className="-mr-2 md:hidden">
              {open ? <X className="size-6" /> : <Menu className="size-6" />}
            </IconButton>
          </div>
        </div>
        {open && <nav id="menu" aria-label="Principal" className="shell grid border-t border-line py-3 text-lg md:hidden">{nav}</nav>}
      </header>
      <main id="conteudo" className="flex-1 pb-20"><Outlet /></main>
    </div>
  );
}
