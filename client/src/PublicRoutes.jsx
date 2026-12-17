import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { useApi } from './hooks/useApi';
import { PublicShell } from './components/layout/PublicShell';
import { PageError } from './components/common/PageError';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ServicesPage } from './pages/ServicesPage';
import { ServiceDetailPage } from './pages/ServiceDetailPage';
import { ClassesPage } from './pages/ClassesPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { GalleryPage } from './pages/GalleryPage';
import { ContactPage } from './pages/ContactPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function PublicRoutes() {
  const state = useApi('/public/home');
  return <PublicShell settings={state.data?.settings}>
    {state.error && !state.data ? <PageError message={state.error} /> : <Routes>
      <Route path="/" element={<HomePage state={state} />} />
      <Route path="/about" element={<AboutPage state={state} />} />
      <Route path="/services" element={<ServicesPage state={state} />} />
      <Route path="/services/:slug" element={<ServiceDetailPage state={state} />} />
      <Route path="/classes" element={<ClassesPage state={state} />} />
      <Route path="/materials" element={<MaterialsPage state={state} />} />
      <Route path="/gallery" element={<GalleryPage state={state} />} />
      <Route path="/contact" element={<ContactPage state={state} />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>}
  </PublicShell>;
}
