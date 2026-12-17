import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ThemeProvider } from './context/ThemeContext';
import { PublicDataProvider } from './hooks/useApi';
import { PublicRoutes } from './PublicRoutes';
import { PageLoading } from './components/common/PageLoading';

const AdminLoginPage = lazy(() => import('./admin/AdminLoginPage').then(m => ({ default: m.AdminLoginPage })));
const AdminPage = lazy(() => import('./admin/AdminPage').then(m => ({ default: m.AdminPage })));

function NavigationEffects() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App({ initialData, Router = BrowserRouter, routerProps = {} }) {
  return <ThemeProvider><PublicDataProvider value={initialData}><Router {...routerProps}>
    <Toaster position="top-right" richColors />
    <NavigationEffects />
    <Routes>
      <Route path="/admin/login" element={<Suspense fallback={<PageLoading />}><AdminLoginPage /></Suspense>} />
      <Route path="/admin" element={<Suspense fallback={<PageLoading />}><AdminPage /></Suspense>} />
      <Route path="*" element={<PublicRoutes />} />
    </Routes>
  </Router></PublicDataProvider></ThemeProvider>;
}
