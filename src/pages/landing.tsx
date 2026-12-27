import { Link } from 'react-router';
import { useMe, usePublic } from '../api';
import { Cover } from '../components/cover';
import { buttonClass, useTitle, Wordmark } from '../components/ui';

export function LandingPage() {
  useTitle('');
  const { data } = usePublic();
  const me = useMe();
  const enter = me.data ? { to: '/members', label: 'Abrir minhas aulas' } : { to: '/login', label: 'Entrar' };
  const courses = data?.courses ?? [];
  return (
    <div className="min-h-dvh">
      <header className="shell flex h-20 items-center justify-between">
        <Wordmark to="/" />
        <Link to={enter.to} className={buttonClass('secondary')}>{enter.label}</Link>
      </header>
      <main>
        <section className="shell pt-14 pb-16 sm:pt-24 sm:pb-20">
          <h1 className="max-w-[14ch] text-[clamp(2.9rem,9.5vw,7.25rem)] leading-[0.92] font-extrabold tracking-[-0.045em]">Prospere na nova economia.</h1>
          <div className="mt-8 flex flex-col gap-8 sm:mt-10 md:flex-row md:items-end md:justify-between">
            <p className="max-w-[46ch] text-lg text-muted sm:text-xl">Aulas diretas para construir um negócio digital do zero, no seu ritmo. Você para quando quiser e volta exatamente na aula em que estava.</p>
            {data?.contactUrl && <a href={data.contactUrl} className={buttonClass('primary', 'min-h-13 px-7 text-lg')}>Quero participar</a>}
          </div>
        </section>
        {courses.length > 0 && (
          <section className="border-t border-line bg-surface-1 py-14 sm:py-20">
            <div className="shell">
              <h2 className="mb-8 text-2xl font-bold sm:text-3xl">O que você encontra aqui dentro</h2>
              <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {courses.map((course) => (
                  <li key={course.slug}>
                    <Cover title={course.title} category={course.category} url={course.coverUrl} className="rounded-xl" />
                    <h3 className="mt-4 text-lg font-semibold">{course.title}</h3>
                    <p className="mt-1 text-muted">{course.summary}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
      <footer className="shell border-t border-line py-8 text-sm text-muted">THRVCLUB, {new Date().getFullYear()}</footer>
    </div>
  );
}
