import { Route, Routes } from 'react-router';
import { AccountPage } from '../features/account/AccountPage.js';
import { LoginPage } from '../features/auth/LoginPage.js';
import { RegisterPage } from '../features/auth/RegisterPage.js';
import { NotFoundScreen } from '../features/foundation/NotFoundScreen.js';
import { ProjectLayout } from '../features/projects/ProjectLayout.js';
import { ProjectOverviewPage } from '../features/projects/ProjectOverviewPage.js';
import { ProjectSettingsPage } from '../features/projects/ProjectSettingsPage.js';
import { ProjectsPage } from '../features/projects/ProjectsPage.js';
import { AppLayout } from './AppLayout.js';
import { ProtectedRoute } from './ProtectedRoute.js';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<ProjectsPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/projects/:pid" element={<ProjectLayout />}>
            <Route index element={<ProjectOverviewPage />} />
            <Route path="settings" element={<ProjectSettingsPage />} />
          </Route>
        </Route>
      </Route>

      <Route element={<AppLayout />}>
        <Route path="*" element={<NotFoundScreen />} />
      </Route>
    </Routes>
  );
}
