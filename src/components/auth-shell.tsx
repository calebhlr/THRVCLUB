import type { ReactNode } from 'react';
import { Wordmark } from './ui';

export const AuthShell = ({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) => (
  <main className="shell flex min-h-dvh max-w-md! flex-col justify-center gap-8 py-12">
    <Wordmark to="/" />
    <div className="grid gap-2"><h1 className="text-4xl font-extrabold">{title}</h1><p className="text-muted">{intro}</p></div>
    {children}
  </main>
);
