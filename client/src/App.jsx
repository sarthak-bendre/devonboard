// Every route of the app in one place.
//
// GuestRoute     → only for logged-out users (login, register)
// ProtectedRoute → must be logged in
// RoleRoute      → must have the given role (the API enforces this too)
import { lazy } from 'react';
import { Route, Routes } from 'react-router';
import GuestRoute from './routes/GuestRoute';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';
import HomeRedirect from './routes/HomeRedirect';
import AppLayout from './layouts/AppLayout';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';

// Pages behind login are loaded only when first opened (code splitting): the login page
// does not download the markdown renderer, the plan editor, etc. The <Suspense> fallback
// for these is in AppLayout and ProjectLayout, so the header and tabs stay visible.
const ProjectsPage = lazy(() => import('./pages/lead/ProjectsPage'));
const ProjectLayout = lazy(() => import('./pages/lead/ProjectLayout'));
const DashboardTab = lazy(() => import('./pages/lead/DashboardTab'));
const DocsTab = lazy(() => import('./pages/lead/DocsTab'));
const DocEditorPage = lazy(() => import('./pages/lead/DocEditorPage'));
const PlansTab = lazy(() => import('./pages/lead/PlansTab'));
const PlanEditorPage = lazy(() => import('./pages/lead/PlanEditorPage'));
const SettingsTab = lazy(() => import('./pages/lead/SettingsTab'));
const MyOnboardingPage = lazy(() => import('./pages/dev/MyOnboardingPage'));
const AssignmentPage = lazy(() => import('./pages/dev/AssignmentPage'));
const DocReaderPage = lazy(() => import('./pages/dev/DocReaderPage'));
const AskPage = lazy(() => import('./pages/dev/AskPage'));

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<HomeRedirect />} />

          <Route element={<RoleRoute roles={['lead']} />}>
            <Route path="/lead/projects" element={<ProjectsPage />} />
            {/* One project: ProjectLayout loads it and shows the tabs; children are the tabs. */}
            <Route path="/lead/projects/:projectId" element={<ProjectLayout />}>
              <Route index element={<DashboardTab />} />
              <Route path="docs" element={<DocsTab />} />
              <Route path="docs/new" element={<DocEditorPage />} />
              <Route path="docs/:docId" element={<DocEditorPage />} />
              <Route path="plans" element={<PlansTab />} />
              <Route path="plans/new" element={<PlanEditorPage />} />
              <Route path="plans/:planId" element={<PlanEditorPage />} />
              <Route path="settings" element={<SettingsTab />} />
            </Route>
          </Route>

          <Route element={<RoleRoute roles={['developer']} />}>
            <Route path="/dev/onboarding" element={<MyOnboardingPage />} />
            <Route path="/dev/assignments/:assignmentId" element={<AssignmentPage />} />
            <Route path="/dev/docs/:docId" element={<DocReaderPage />} />
            <Route path="/dev/ask" element={<AskPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
