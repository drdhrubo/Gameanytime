import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { AppErrorBoundary, AuthProvider } from './components/AuthProvider';
import { Layout } from './components/Layout';
import { SettingsModal } from './components/SettingsModal';
import { Toast } from './components/ui/Primitives';
import { usePageVisibilityTimer } from './hooks/usePageVisibilityTimer';
import { HomePage } from './pages/HomePage';
import { useGameStore } from './store/useGameStore';
import { RouterProvider, useRouter } from './utils/router';

const ArchivePage = lazy(() => import('./pages/ArchivePage'));
const StatsPage = lazy(() => import('./pages/StatsPage'));
const LevelsPage = lazy(() => import('./pages/LevelsPage'));
const AboutPage = lazy(() =>
  import('./pages/StaticPages').then((m) => ({ default: m.AboutPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/StaticPages').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/StaticPages').then((m) => ({ default: m.TermsPage }))
);
const ContactPage = lazy(() =>
  import('./pages/StaticPages').then((m) => ({ default: m.ContactPage }))
);

function AppContent() {
  const { pathname, navigate } = useRouter();
  const { settings, toast, clearToast, syncDayRollover } = useGameStore();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [forceTutorial, setForceTutorial] = useState(false);

  usePageVisibilityTimer();

  useEffect(() => {
    syncDayRollover();
  }, [syncDayRollover]);

  // Keep <html> dark class synchronized with user setting + OS preference
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark =
        settings.theme === 'dark' ||
        (settings.theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', isDark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.classList.toggle(
      'reduced-motion',
      settings.reducedMotion
    );
  }, [settings.reducedMotion]);

  const handleOpenHelp = () => {
    setForceTutorial(true);
    if (pathname !== '/') {
      navigate('/');
    }
  };

  const routeFallback = (
    <div className="max-w-lg mx-auto py-16 text-center text-sm text-[#555E6B] dark:text-[#9AA5B5]">
      Loading...
    </div>
  );

  const renderRoute = () => {
    switch (pathname) {
      case '/':
        return (
          <HomePage
            forceTutorial={forceTutorial}
            onTutorialDone={() => setForceTutorial(false)}
          />
        );
      case '/archive':
        return (
          <Suspense fallback={routeFallback}>
            <ArchivePage />
          </Suspense>
        );
      case '/stats':
        return (
          <Suspense fallback={routeFallback}>
            <StatsPage />
          </Suspense>
        );
      case '/levels':
      case '/practice':
        return (
          <Suspense fallback={routeFallback}>
            <LevelsPage onOpenAuth={() => setAuthModalOpen(true)} />
          </Suspense>
        );
      case '/about':
        return (
          <Suspense fallback={routeFallback}>
            <AboutPage />
          </Suspense>
        );
      case '/privacy':
        return (
          <Suspense fallback={routeFallback}>
            <PrivacyPage />
          </Suspense>
        );
      case '/terms':
        return (
          <Suspense fallback={routeFallback}>
            <TermsPage />
          </Suspense>
        );
      case '/contact':
        return (
          <Suspense fallback={routeFallback}>
            <ContactPage />
          </Suspense>
        );
      default:
        return (
          <HomePage
            forceTutorial={forceTutorial}
            onTutorialDone={() => setForceTutorial(false)}
          />
        );
    }
  };

  return (
    <Layout
      onOpenHelp={handleOpenHelp}
      onOpenSettings={() => setSettingsOpen(true)}
      onOpenAuth={() => setAuthModalOpen(true)}
    >
      {renderRoute()}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

      <Toast
        message={toast?.message ?? null}
        tone={toast?.tone}
        onDismiss={clearToast}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <RouterProvider>
          <AppContent />
        </RouterProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
