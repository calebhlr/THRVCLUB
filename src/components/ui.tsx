import { X } from 'lucide-react';
import { type ButtonHTMLAttributes, type ReactNode, useEffect, useId, useRef } from 'react';
import { Link } from 'react-router';

const styles = {
  primary: 'bg-pink text-bg hover:bg-pink-hover',
  secondary: 'bg-surface-3 text-text border border-line-strong hover:border-pink',
  ghost: 'text-muted hover:text-text',
  danger: 'text-danger border border-danger/40 hover:bg-danger/10',
};
export const buttonClass = (variant: keyof typeof styles = 'primary', extra = '') =>
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 font-semibold transition-colors disabled:opacity-50 ${styles[variant]} ${extra}`;

export const Button = ({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof styles }) => (
  <button type="button" {...props} className={buttonClass(variant, className)} />
);
export const IconButton = ({ label, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) => (
  <button type="button" aria-label={label} title={label} {...props} className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-3 hover:text-text disabled:opacity-30 ${className}`} />
);

export function Field({ label, hint, children }: { label: string; hint?: string; children: (props: { id: string; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children({ id, ...(hint ? { 'aria-describedby': `${id}-hint` } : {}) })}
      {hint && <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

export const ErrorText = ({ error }: { error: Error | null }) => error && <p role="alert" className="text-sm font-medium text-danger">{error.message}</p>;

export const Loading = ({ label = 'Carregando' }: { label?: string }) => (
  <div role="status" className="shell grid gap-6 py-10">
    <span className="sr-only">{label}</span>
    <div className="h-56 animate-pulse rounded-2xl bg-surface-2 sm:h-72" />
    <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse rounded-xl bg-surface-1" />)}</div>
  </div>
);

export const Message = ({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) => (
  <div className="flex max-w-prose flex-col items-start gap-3 py-10">
    <h2 className="text-2xl font-bold">{title}</h2>
    <p className="text-muted">{children}</p>
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export const LoadError = ({ error, retry }: { error: Error; retry: () => void }) => (
  <div className="shell" role="alert"><Message title="Não deu para carregar" action={<Button onClick={retry}>Tentar de novo</Button>}>{error.message}</Message></div>
);

export const Wordmark = ({ to }: { to: string }) => (
  <Link to={to} className="text-xl font-extrabold tracking-tight" aria-label="THRVCLUB, início">THRV<span className="font-medium text-pink">CLUB</span></Link>
);

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={onClose} className="w-[min(36rem,calc(100vw-2rem))] rounded-2xl border border-line-strong bg-surface-2 p-5 sm:p-7">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 id={titleId} className="text-xl font-bold">{title}</h2>
        <IconButton label="Fechar" onClick={() => ref.current?.close()}><X className="size-5" /></IconButton>
      </div>
      {children}
    </dialog>
  );
}

export function useTitle(title: string) {
  useEffect(() => { document.title = title ? `${title} | THRVCLUB` : 'THRVCLUB'; }, [title]);
}
