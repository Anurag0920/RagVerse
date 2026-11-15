import React from 'react';
import {
  Video,
  Image as ImageIcon,
  FileText,
  FileSpreadsheet,
  FileCode,
  Wrench,
  Layers,
  Home
} from 'lucide-react';
import type { ActiveModule } from '../types';

interface NavbarProps {
  activeModule: ActiveModule;
  setActiveModule: (module: ActiveModule) => void;
  onNavigateHome?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeModule, setActiveModule, onNavigateHome }) => {
  const navItems = [
    { id: 'video' as ActiveModule, label: 'Video Editor', icon: Video, badge: 'Pro' },
    { id: 'photo' as ActiveModule, label: 'Photo Editor', icon: ImageIcon },
    { id: 'pdf' as ActiveModule, label: 'PDF Tools', icon: FileText },
    { id: 'document' as ActiveModule, label: 'Document Converter', icon: FileCode },
    { id: 'spreadsheet' as ActiveModule, label: 'Spreadsheet Converter', icon: FileSpreadsheet },
    { id: 'utilities' as ActiveModule, label: 'Quick Utilities', icon: Wrench, badge: 'JSON+' },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#0d1322]/90 backdrop-blur-md border-b border-slate-800/80 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <button
            type="button"
            aria-label="Go to RagVerse overview home"
            className="flex items-center gap-3 cursor-pointer select-none text-left focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-xl p-1 transition-all"
            onClick={() => {
              if (onNavigateHome) {
                onNavigateHome();
              } else {
                setActiveModule('video');
              }
            }}
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 ring-1 ring-white/20 shrink-0">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-100 to-indigo-300 bg-clip-text text-transparent">
                  RagVerse
                </span>
                <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  All-in-One
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-400 font-medium">Creative & Conversion Workspace</p>
            </div>
          </button>

          {/* Module Nav Links */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-1.5 bg-slate-900/60 p-1.5 rounded-xl border border-slate-800/60">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveModule(item.id)}
                  aria-label={`Switch to ${item.label}`}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-600/30 font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className={`text-[9px] px-1.5 py-0.2 rounded-full ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-indigo-950/80 text-indigo-400 border border-indigo-500/30'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Action */}
          <div className="flex items-center gap-2.5">
            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                aria-label="Return to Overview"
                className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-slate-800 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                <Home className="w-3.5 h-3.5 text-slate-400" />
                <span>Overview</span>
              </button>
            )}

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="hidden sm:inline">100% Client-Side</span>
              <span className="sm:hidden font-mono text-[11px]">Local</span>
            </div>
          </div>
        </div>

        {/* Mobile Navigation bar */}
        <div className="md:hidden flex items-center overflow-x-auto py-2.5 space-x-2 border-t border-slate-800/60 no-scrollbar touch-scroll">
          {onNavigateHome && (
            <button
              type="button"
              onClick={onNavigateHome}
              aria-label="Return to overview"
              className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs whitespace-nowrap bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800/80 transition-all cursor-pointer shrink-0"
            >
              <Home className="w-3.5 h-3.5 text-slate-400" />
              <span>Overview</span>
            </button>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveModule(item.id)}
                aria-label={`Switch to ${item.label}`}
                className={`flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl text-xs whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white font-semibold shadow-md shadow-indigo-600/30'
                    : 'bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800/80'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
