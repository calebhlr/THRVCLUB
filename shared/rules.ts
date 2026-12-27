import type { Course, LessonSummary, ModuleSummary, Role } from './types';

export const flattenLessons = (modules: ModuleSummary[]): LessonSummary[] => modules.flatMap((m) => m.lessons);

export function getAdjacentLessons(lessons: LessonSummary[], slug: string) {
  const index = lessons.findIndex((l) => l.slug === slug);
  if (index === -1) return { previous: null, next: null };
  return { previous: lessons[index - 1] ?? null, next: lessons[index + 1] ?? null };
}

export function computeStats(modules: ModuleSummary[]) {
  const lessons = flattenLessons(modules);
  const completedCount = lessons.filter((l) => l.completed).length;
  return {
    lessonCount: lessons.length,
    completedCount,
    durationSeconds: lessons.reduce((sum, l) => sum + l.durationSeconds, 0),
    percent: lessons.length === 0 ? 0 : Math.floor((completedCount / lessons.length) * 100),
  };
}

/** Próxima aula pendente a partir da última vista. Se não houver, a primeira pendente. Tudo concluído: null. */
export function getResumeLesson(lessons: LessonSummary[], lastViewedId: string | null): LessonSummary | null {
  const from = Math.max(0, lessons.findIndex((l) => l.id === lastViewedId));
  const pending = (l: LessonSummary) => !l.completed && !l.locked;
  return lessons.slice(from).find(pending) ?? lessons.find(pending) ?? null;
}

export type ProgressState = 'not-started' | 'in-progress' | 'completed';

export function getProgressState(course: Pick<Course, 'modules' | 'lastViewedAt'>): ProgressState {
  const { lessonCount, completedCount } = computeStats(course.modules);
  if (lessonCount > 0 && completedCount === lessonCount) return 'completed';
  return completedCount > 0 || course.lastViewedAt !== null ? 'in-progress' : 'not-started';
}

export function canWatch(input: { role: Role; enrolled: boolean; isPreview: boolean }): boolean {
  return input.role === 'admin' || input.enrolled || input.isPreview;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return seconds > 0 ? 'menos de 1 min' : '0 min';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}min`;
}

/** Texto sem acento e em minúsculas, para a busca encontrar "introducao" em "Introdução". */
export const normalize = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const slugify = (text: string): string =>
  normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '') || 'item';

export function searchCatalog(courses: Course[], query: string) {
  const term = normalize(query);
  if (!term) return { courses: [], lessons: [] };
  const matches = (text: string) => normalize(text).includes(term);
  return {
    courses: courses.filter((c) => [c.title, c.summary, c.category, c.instructor].some(matches)),
    lessons: courses.flatMap((course) =>
      flattenLessons(course.modules).filter((l) => matches(l.title)).map((lesson) => ({ course, lesson })),
    ),
  };
}
