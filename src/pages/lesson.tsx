import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Lock, VideoOff } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { flattenLessons, getAdjacentLessons } from '../../shared/rules';
import { api, useCatalog, useCompletion, useLesson } from '../api';
import { Curriculum } from '../components/curriculum';
import { Player } from '../components/player';
import { Trail } from '../components/trail';
import { Button, buttonClass, ErrorText, Loading, LoadError, useTitle } from '../components/ui';
import { NotFoundPage } from './not-found';

export function LessonPage() {
  const { courseSlug, lessonSlug = '' } = useParams();
  const catalog = useCatalog();
  const course = catalog.data?.find((c) => c.slug === courseSlug);
  const lessons = course ? flattenLessons(course.modules) : [];
  const lesson = lessons.find((l) => l.slug === lessonSlug);
  const detail = useLesson(lesson?.id);
  const completion = useCompletion();
  const client = useQueryClient();
  const navigate = useNavigate();
  useTitle(lesson?.title ?? 'Aula');

  const viewedId = detail.data?.locked === false ? detail.data.id : undefined;
  useEffect(() => {
    if (!viewedId) return;
    completion.reset();
    api(`/lessons/${viewedId}/view`, 'POST')
      .then(() => client.invalidateQueries({ queryKey: ['catalog'] }))
      .catch((error: unknown) => console.warn('[VideoLibrary] visita não registrada', error));
  }, [viewedId]);

  if (catalog.isPending) return <Loading />;
  if (catalog.isError) return <LoadError error={catalog.error} retry={() => void catalog.refetch()} />;
  if (!course || !lesson) return <NotFoundPage what="Aula não encontrada" />;

  const { previous, next } = getAdjacentLessons(lessons, lesson.slug);
  const path = (slug: string) => `/members/library/${course.slug}/lesson/${slug}`;
  const complete = () => completion.mutate({ lessonId: lesson.id, completed: true });
  const video = detail.data?.video;

  return (
    <div className="shell pt-5">
      <nav aria-label="Você está em" className="mb-4"><Link to={`/members/library/${course.slug}`} className="inline-flex min-h-11 items-center gap-2 font-medium text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden /> {course.title}</Link></nav>
      <div className="grid gap-10 lg:grid-cols-[1fr_21rem]">
        <div className="min-w-0">
          <div className="-mx-[clamp(1rem,4vw,2.5rem)] overflow-hidden border-line bg-surface-1 sm:mx-0 sm:rounded-2xl sm:border">
            {detail.isPending ? <div role="status" className="aspect-video animate-pulse bg-surface-2"><span className="sr-only">Carregando vídeo</span></div>
              : detail.isError ? <div className="flex aspect-video flex-col items-center justify-center gap-4 p-6 text-center"><p role="alert">{detail.error.message}</p><Button variant="secondary" onClick={() => void detail.refetch()}>Tentar de novo</Button></div>
              : video ? <Player key={lesson.id} video={video} title={lesson.title} onFinish={complete} />
              : (
                <div className="flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center">
                  {detail.data.locked ? <Lock className="size-8 text-pink" aria-hidden /> : <VideoOff className="size-8 text-muted" aria-hidden />}
                  <p className="text-lg font-semibold">{detail.data.locked ? 'Aula bloqueada' : 'O vídeo ainda não está disponível'}</p>
                  <p className="max-w-[42ch] text-muted">{detail.data.locked ? `Você precisa ter acesso a ${course.title} para assistir.` : 'Volte mais tarde. As outras aulas continuam abertas.'}</p>
                </div>
              )}
          </div>
          <div className="mt-6 grid gap-6">
            <h1 className="text-2xl font-extrabold sm:text-4xl">{lesson.title}</h1>
            {detail.data?.locked === false && (
              <div className="grid gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {lesson.completed ? (
                    <>
                      {next && <Link to={path(next.slug)} className={buttonClass()}>Próxima aula <ArrowRight className="size-4" aria-hidden /></Link>}
                      <Button variant="secondary" disabled={completion.isPending} onClick={() => completion.mutate({ lessonId: lesson.id, completed: false })}><Check className="size-4 text-success" aria-hidden /> Concluída, desmarcar</Button>
                    </>
                  ) : (
                    <>
                      <Button disabled={completion.isPending} onClick={() => completion.mutate({ lessonId: lesson.id, completed: true }, { onSuccess: () => { if (next) navigate(path(next.slug)); } })}>
                        <Check className="size-4" aria-hidden /> {next ? 'Concluir e ir para a próxima' : 'Concluir o curso'}
                      </Button>
                    </>
                  )}
                </div>
                <ErrorText error={completion.error} />
              </div>
            )}
            {detail.data?.description && <p className="max-w-prose text-lg whitespace-pre-line text-muted">{detail.data.description}</p>}
          </div>
          <nav aria-label="Aulas" className="mt-10 grid grid-cols-2 gap-4 border-t border-line pt-5">
            {previous ? <Link to={path(previous.slug)} className="group min-w-0"><span className="text-sm text-muted">Anterior</span><span className="line-clamp-2 font-semibold group-hover:text-pink">{previous.title}</span></Link> : <span />}
            {next && <Link to={path(next.slug)} className="group min-w-0 text-right"><span className="text-sm text-muted">Próxima</span><span className="line-clamp-2 font-semibold group-hover:text-pink">{next.title}</span></Link>}
          </nav>
        </div>
        <aside className="grid content-start gap-5">
          {course.enrolled && <Trail modules={course.modules} currentId={lesson.id} tall />}
          <Curriculum course={course} currentId={lesson.id} />
        </aside>
      </div>
    </div>
  );
}
