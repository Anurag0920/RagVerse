import { useState, useEffect, lazy, Suspense } from 'react';
import { Navbar } from './components/Navbar';
import { WelcomePage } from './components/WelcomePage';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { ActiveModule } from './types';
import { Loader2 } from 'lucide-react';

// Code split modules for instantaneous initial load
const PhotoEditor = lazy(() => import('./components/PhotoEditor/PhotoEditor').then(m => ({ default: m.PhotoEditor })));
const VideoEditor = lazy(() => import('./components/VideoEditor/VideoEditor').then(m => ({ default: m.VideoEditor })));
const PdfEditor = lazy(() => import('./components/PdfEditor/PdfEditor').then(m => ({ default: m.PdfEditor })));
const DocumentConverter = lazy(() => import('./components/DocumentConverter/DocumentConverter').then(m => ({ default: m.DocumentConverter })));
const QrGenerator = lazy(() => import('./components/QrGenerator/QrGenerator').then(m => ({ default: m.QrGenerator })));

const VALID_MODULES: ActiveModule[] = ['photo', 'video', 'pdf', 'document', 'qr'];

function getInitialState(): { view: 'welcome' | 'app'; module: ActiveModule } {
  if (typeof window === 'undefined') {
    return { view: 'welcome', module: 'photo' };
  }
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const toolParam = params.get('tool') as ActiveModule | null;
  const initialModule = (toolParam && VALID_MODULES.includes(toolParam)) ? toolParam : 'photo';

  if (path === '/app' || path.startsWith('/app/')) {
    return { view: 'app', module: initialModule };
  }
  return { view: 'welcome', module: initialModule };
}

export default function App() {
  const [initial] = useState(getInitialState);
  const [currentView, setCurrentView] = useState<'welcome' | 'app'>(initial.view);
  const [activeModule, setActiveModule] = useState<ActiveModule>(initial.module);

  // Sync state with browser back/forward buttons (popstate)
  useEffect(() => {
    if (!window.history.state || typeof window.history.state.inAppIndex !== 'number') {
      window.history.replaceState(
        { inAppIndex: 0, view: initial.view, tool: initial.module },
        '',
        window.location.href
      );
    }

    const handlePopState = () => {
      const path = window.location.pathname;
      const params = new URLSearchParams(window.location.search);
      const toolParam = params.get('tool') as ActiveModule | null;

      if (path === '/app' || path.startsWith('/app/')) {
        setCurrentView('app');
        if (toolParam && VALID_MODULES.includes(toolParam)) {
          setActiveModule(toolParam);
        }
      } else {
        setCurrentView('welcome');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [initial.view, initial.module]);

  const navigateToApp = (tool?: ActiveModule) => {
    const targetTool = tool || activeModule;
    setActiveModule(targetTool);
    setCurrentView('app');
    const targetUrl = `/app?tool=${targetTool}`;
    const currentIndex = typeof window.history.state?.inAppIndex === 'number' ? window.history.state.inAppIndex : 0;
    if (window.location.pathname !== '/app' || window.location.search !== `?tool=${targetTool}`) {
      window.history.pushState({ inAppIndex: currentIndex + 1, view: 'app', tool: targetTool }, '', targetUrl);
    }
  };

  const handleSelectModule = (module: ActiveModule) => {
    if (activeModule === module && currentView === 'app') return;
    setActiveModule(module);
    const targetUrl = `/app?tool=${module}`;
    const currentIndex = typeof window.history.state?.inAppIndex === 'number' ? window.history.state.inAppIndex : 0;
    if (window.location.pathname !== '/app' || window.location.search !== `?tool=${module}`) {
      window.history.pushState({ inAppIndex: currentIndex + 1, view: 'app', tool: module }, '', targetUrl);
    }
  };

  const navigateToHome = () => {
    setCurrentView('welcome');
    const currentIndex = typeof window.history.state?.inAppIndex === 'number' ? window.history.state.inAppIndex : 0;
    if (window.location.pathname !== '/') {
      window.history.pushState({ inAppIndex: currentIndex + 1, view: 'welcome' }, '', '/');
    }
  };

  const handleBack = () => {
    const currentIndex = typeof window.history.state?.inAppIndex === 'number' ? window.history.state.inAppIndex : 0;
    if (currentIndex > 0) {
      window.history.back();
    } else {
      navigateToHome();
    }
  };

  // Render Welcome Landing Page
  if (currentView === 'welcome') {
    return <WelcomePage onOpenApp={navigateToApp} />;
  }

  // Render Studio Workspace View
  return (
    <div className="min-h-screen bg-[#FFF9FA] text-slate-900 flex flex-col selection:bg-[#FD1843] selection:text-white">
      {/* Top Navbar */}
      <Navbar
        activeModule={activeModule}
        setActiveModule={handleSelectModule}
        onNavigateHome={navigateToHome}
      />

      {/* Main Workspace Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center p-24 text-slate-500 space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#FD1843]" />
              <span className="text-xs font-medium">Loading workspace module...</span>
            </div>
          }
        >
          {activeModule === 'photo' && (
            <ErrorBoundary moduleName="Photo Editor">
              <PhotoEditor onBack={handleBack} />
            </ErrorBoundary>
          )}

          {activeModule === 'video' && (
            <ErrorBoundary moduleName="Video Editor">
              <VideoEditor onBack={handleBack} />
            </ErrorBoundary>
          )}

          {activeModule === 'pdf' && (
            <ErrorBoundary moduleName="PDF Editor">
              <PdfEditor onBack={handleBack} />
            </ErrorBoundary>
          )}

          {activeModule === 'document' && (
            <ErrorBoundary moduleName="Document Converter & Editor">
              <DocumentConverter onBack={handleBack} />
            </ErrorBoundary>
          )}

          {activeModule === 'qr' && (
            <ErrorBoundary moduleName="QR Generator">
              <QrGenerator onBack={handleBack} />
            </ErrorBoundary>
          )}
        </Suspense>
      </main>

      {/* Workspace Footer */}
      <footer className="border-t border-slate-200/80 py-4 bg-[#FFF9FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            Designed & created by Anurag Chaudhary, with love 💙
          </p>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>Client-Side Processing (Zero Cloud Uploads)</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
