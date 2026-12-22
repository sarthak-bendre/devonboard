// Every route of the app in one place.
//
// GuestRoute     → only for logged-out users (login, register)
// ProtectedRoute → must be logged in
// RoleRoute      → must have the given role (the API enforces this too)
import { Route, Routes } from 'react-router';
import GuestRoute from './routes/GuestRoute';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';
import HomeRedirect from './routes/HomeRedirect';
import AppLayout from './layouts/AppLayout';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ProjectsPage from './pages/lead/ProjectsPage';
import ProjectLayout from './pages/lead/ProjectLayout';
import DashboardTab from './pages/lead/DashboardTab';
import DocsTab from './pages/lead/DocsTab';
import DocEditorPage from './pages/lead/DocEditorPage';
import PlansTab from './pages/lead/PlansTab';
import PlanEditorPage from './pages/lead/PlanEditorPage';
import SettingsTab from './pages/lead/SettingsTab';
import MyOnboardingPage from './pages/dev/MyOnboardingPage';
import AssignmentPage from './pages/dev/AssignmentPage';
import DocReaderPage from './pages/dev/DocReaderPage';
import AskPage from './pages/dev/AskPage';
import NotFoundPage from './pages/NotFoundPage';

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
