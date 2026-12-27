import '@fontsource-variable/schibsted-grotesk';
import './styles.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { queryClient } from './api';
import { ErrorBoundary } from './components/error-boundary';
import { Layout } from './components/layout';
import { Loading } from './components/ui';
import { CoursePage } from './pages/course';
import { HomePage } from './pages/home';
import { InvitePage } from './pages/invite';
import { LandingPage } from './pages/landing';
import { LessonPage } from './pages/lesson';
import { LibraryPage } from './pages/library';
import { LoginPage } from './pages/login';
import { NotFoundPage } from './pages/not-found';
import { ProfilePage } from './pages/profile';
import { SearchPage } from './pages/search';

const AdminCourses = lazy(() => import('./pages/admin/courses'));
const AdminCourse = lazy(() => import('./pages/admin/course'));
const AdminMembers = lazy(() => import('./pages/admin/members'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route index element={<LandingPage />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="invite" element={<InvitePage />} />
              <Route path="members" element={<Layout />}>
                <Route index element={<HomePage />} />
                <Route path="library" element={<LibraryPage />} />
                <Route path="library/:courseSlug" element={<CoursePage />} />
                <Route path="library/:courseSlug/lesson/:lessonSlug" element={<LessonPage />} />
                <Route path="search" element={<SearchPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
              <Route path="admin" element={<Layout admin />}>
                <Route index element={<AdminCourses />} />
                <Route path="courses/:id" element={<AdminCourse />} />
                <Route path="members" element={<AdminMembers />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
