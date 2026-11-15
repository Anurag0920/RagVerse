import { useState, useEffect, lazy, Suspense } from 'react';
import { Navbar } from './components/Navbar';
import { WelcomePage } from './components/WelcomePage';
import type { ActiveModule } from './types';
import { ShieldCheck, Cpu, Loader2 } from 'lucide-react';

// Code split modules for instantaneous initial load
const VideoEditor = lazy(() => import('./components/VideoEditor/VideoEditor').then(m => ({ default: m.VideoEditor })));
const PhotoEditor = lazy(() => import('./components/PhotoEditor/PhotoEditor').then(m => ({ default: m.PhotoEditor })));
const PdfTools = lazy(() => import('./components/PdfTools/PdfTools').then(m => ({ default: m.PdfTools })));
const DocumentConverter = lazy(() => import('./components/DocumentConverter/DocumentConverter').then(m => ({ default: m.DocumentConverter })));
const SpreadsheetConverter = lazy(() => import('./components/SpreadsheetConverter/SpreadsheetConverter').then(m => ({ default: m.SpreadsheetConverter })));
const QuickUtilities = lazy(() => import('./components/QuickUtilities/QuickUtilities').then(m => ({ default: m.QuickUtilities })));

const VALID_MODULES: ActiveModule[] = ['video', 'photo', 'pdf', 'document', 'spreadsheet', 'utilities'];

function getInitialState(): { view: 'welcome' | 'app'; module: ActiveModule } {
  if (typeof window === 'undefined') {
    return { view: 'welcome', module: 'video' };
  }
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const toolParam = params.get('tool') as ActiveModule | null;
  const initialModule = (toolParam && VALID_MODULES.includes(toolParam)) ? toolParam : 'video';

  if (path === '/app' || path.startsWith('/app/')) {
    return { view: 'app', module: initialModule };
  }
  return { view: 'welcome', module: initialModule };
}

export function App() {
  const [initial] = useState(getInitialState);
  const [currentView, setCurrentView] = useState<'welcome' | 'app'>(initial.view);
  const [activeModule, setActiveModule] = useState<ActiveModule>(initial.module);

  // Sync state with browser back/forward buttons (popstate)
  useEffect(() => {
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
  }, []);

  const navigateToApp = (tool?: ActiveModule) => {
    const targetTool = tool || activeModule;
    setActiveModule(targetTool);
    setCurrentView('app');
    const targetUrl = `/app?tool=${targetTool}`;
    if (window.location.pathname !== '/app' || window.location.search !== `?tool=${targetTool}`) {
      window.history.pushState({ view: 'app', tool: targetTool }, '', targetUrl);
    }
  };

  const handleSelectModule = (module: ActiveModule) => {
    setActiveModule(module);
    const targetUrl = `/app?tool=${module}`;
    if (window.location.pathname !== '/app' || window.location.search !== `?tool=${module}`) {
      window.history.pushState({ view: 'app', tool: module }, '', targetUrl);
    }
  };

  const navigateToHome = () => {
    setCurrentView('welcome');
    if (window.location.pathname !== '/') {
      window.history.pushState({ view: 'welcome' }, '', '/');
    }
  };

  // Render Welcome Landing Page
  if (currentView === 'welcome') {
    return <WelcomePage onOpenApp={navigateToApp} />;
  }

  // Render Studio Workspace View
  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col selection:bg-indigo-500 selection:text-white">
      {/* Top Navbar */}
      <Navbar
        activeModule={activeModule}
        setActiveModule={handleSelectModule}
        onNavigateHome={navigateToHome}
      />

      {/* Main Workspace Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
              <span className="text-xs font-medium">Loading workspace module...</span>
            </div>
          }
        >
          {activeModule === 'video' && <VideoEditor />}
          {activeModule === 'photo' && <PhotoEditor />}
          {activeModule === 'pdf' && <PdfTools />}
          {activeModule === 'document' && <DocumentConverter />}
          {activeModule === 'spreadsheet' && <SpreadsheetConverter />}
          {activeModule === 'utilities' && <QuickUtilities />}
        </Suspense>
      </main>

      {/* Footer & Privacy Banner */}
      <footer className="mt-auto border-t border-slate-800/80 bg-[#0a0f1d]/80 backdrop-blur-sm py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <ShieldCheck className="w-4 h-4" /> Zero-Cloud Privacy (100% Local Processing)
            </span>
            <span className="hidden md:inline text-slate-700">•</span>
            <span className="hidden md:flex items-center gap-1 text-slate-400">
              <Cpu className="w-3.5 h-3.5 text-indigo-400" /> WebAssembly & Canvas Accelerated
            </span>
          </div>

          <div className="flex items-center gap-3 text-slate-400 font-mono text-[11px]">
            <span>RagVerse v2.4.0 (RC)</span>
            <span>•</span>
            <span className="text-slate-400">Offline-First Engine</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
