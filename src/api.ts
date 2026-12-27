import { MutationCache, QueryCache, QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminCourse, AdminCourseRow, AdminMember, Course, LessonDetail, Member, PublicCourse } from '../shared/types';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function api<T = { ok: true }>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, 'Sem conexão. Confira sua internet e tente de novo.');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || data === null) throw new ApiError(res.status, data?.error ?? 'Algo deu errado. Tente de novo.');
  return data;
}

/** Sessão vencida no meio do uso: reconfere quem está logado, e o layout manda para o login. */
const onError = (error: Error) => {
  if (error instanceof ApiError && error.status === 401) void queryClient.invalidateQueries({ queryKey: ['me'] });
};

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: { staleTime: 60_000, retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500) },
  },
});

export const useMe = () => useQuery({
  queryKey: ['me'],
  queryFn: () => api<{ member: Member | null }>('/auth/session').then((data) => data.member),
});
export const usePublic = () => useQuery({ queryKey: ['public'], queryFn: () => api<{ contactUrl: string | null; courses: PublicCourse[] }>('/public') });
export const useCatalog = () => useQuery({ queryKey: ['catalog'], queryFn: () => api<Course[]>('/catalog') });
export const useLesson = (id: string | undefined) => useQuery({
  queryKey: ['lesson', id], queryFn: () => api<LessonDetail>(`/lessons/${id}`), enabled: id !== undefined,
});
export const useAdminCourses = () => useQuery({ queryKey: ['admin', 'courses'], queryFn: () => api<AdminCourseRow[]>('/admin/courses') });
export const useAdminCourse = (id: string) => useQuery({ queryKey: ['admin', 'course', id], queryFn: () => api<AdminCourse>(`/admin/courses/${id}`) });
export const useAdminMembers = () => useQuery({ queryKey: ['admin', 'members'], queryFn: () => api<AdminMember[]>('/admin/members') });

/** Marca a aula na tela na hora e desfaz se o servidor recusar. */
export function useCompletion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, completed }: { lessonId: string; completed: boolean }) => api(`/lessons/${lessonId}/completion`, 'PUT', { completed }),
    onMutate: async ({ lessonId, completed }) => {
      await client.cancelQueries({ queryKey: ['catalog'] });
      const previous = client.getQueryData<Course[]>(['catalog']);
      client.setQueryData<Course[]>(['catalog'], (courses) => courses?.map((course) => ({
        ...course,
        modules: course.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => (l.id === lessonId ? { ...l, completed } : l)) })),
      })));
      return { previous };
    },
    onError: (_error, _input, context) => client.setQueryData(['catalog'], context?.previous),
    onSettled: () => client.invalidateQueries({ queryKey: ['catalog'] }),
  });
}

/** Escrita do admin: ao terminar, recarrega o admin, o catálogo e as aulas. */
export function useAdminAction<Input, Output = { ok: true }>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => Promise.all([['admin'], ['catalog'], ['lesson'], ['public']].map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
}
