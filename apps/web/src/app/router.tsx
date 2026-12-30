import { Route, Routes } from 'react-router';
import { AppShell } from './AppShell.js';
import { FoundationPage } from '../features/foundation/FoundationPage.js';
import { NotFoundScreen } from '../features/foundation/NotFoundScreen.js';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<FoundationPage />} />
        <Route path="*" element={<NotFoundScreen />} />
      </Route>
    </Routes>
  );
}
