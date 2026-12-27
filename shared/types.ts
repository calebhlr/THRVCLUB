export type Role = 'member' | 'admin';
export type Level = 'beginner' | 'intermediate' | 'advanced' | 'all';
export type CourseStatus = 'draft' | 'published' | 'archived';
export type VideoProvider = 'youtube' | 'vk';

export type Member = { id: string; email: string; name: string; role: Role };

/** Nunca inclui dados do vídeo: esses só saem na rota da aula, depois da checagem de acesso. */
export type LessonSummary = {
  id: string;
  slug: string;
  title: string;
  durationSeconds: number;
  isPreview: boolean;
  completed: boolean;
  locked: boolean;
};

export type ModuleSummary = { id: string; title: string; lessons: LessonSummary[] };

export type Course = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  level: Level;
  instructor: string;
  coverUrl: string | null;
  isNew: boolean;
  isFeatured: boolean;
  enrolled: boolean;
  lastLessonId: string | null;
  lastViewedAt: number | null;
  modules: ModuleSummary[];
};

export type LessonVideo = { provider: VideoProvider; videoId: string; hash: string | null };
export type LessonDetail = { id: string; description: string; locked: boolean; video: LessonVideo | null };

export type PublicCourse = Pick<Course, 'slug' | 'title' | 'summary' | 'category' | 'coverUrl'>;

export type AdminCourseRow = {
  id: string; title: string; category: string; status: CourseStatus; lessonCount: number; memberCount: number;
};
export type AdminLesson = {
  id: string; title: string; description: string; durationSeconds: number; isPreview: boolean; video: LessonVideo | null;
};
export type AdminModule = { id: string; title: string; lessons: AdminLesson[] };
export type AdminCourse = {
  id: string; slug: string; title: string; summary: string; description: string; category: string; level: Level;
  instructor: string; coverUrl: string | null; status: CourseStatus; isNew: boolean; isFeatured: boolean;
  modules: AdminModule[];
};
export type AdminMember = Member & { active: boolean; courseIds: string[] };
