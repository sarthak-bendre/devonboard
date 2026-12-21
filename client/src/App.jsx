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
import MyOnboardingPage from './pages/dev/MyOnboardingPage';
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
          </Route>

          <Route element={<RoleRoute roles={['developer']} />}>
            <Route path="/dev/onboarding" element={<MyOnboardingPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
