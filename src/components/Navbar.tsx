import React from 'react';
import {
  Image as ImageIcon,
  Video,
  FileText,
  FileCode,
  QrCode
} from 'lucide-react';
import type { ActiveModule } from '../types';

interface NavbarProps {
  activeModule: ActiveModule;
  setActiveModule: (module: ActiveModule) => void;
  onNavigateHome?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeModule, setActiveModule, onNavigateHome }) => {
  const navItems = [
    { id: 'photo' as ActiveModule, label: 'Photo Editor', icon: ImageIcon },
    { id: 'video' as ActiveModule, label: 'Video Editor', icon: Video },
    { id: 'pdf' as ActiveModule, label: 'PDF Editor', icon: FileText },
    { id: 'document' as ActiveModule, label: 'Document Converter', icon: FileCode },
    { id: 'qr' as ActiveModule, label: 'QR Generator', icon: QrCode },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#FFF9FA]/95 border-b border-rose-100/80 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          {/* Logo & Brand */}
          <button
            type="button"
            aria-label="Go to RagVerse overview"
            className="flex items-center cursor-pointer text-left focus:outline-none focus:ring-1 focus:ring-[#FD1843]/40 rounded-lg p-1 transition-colors"
            onClick={() => {
              if (onNavigateHome) {
                onNavigateHome();
              } else {
                setActiveModule('photo');
              }
            }}
          >
            <img
              src="/ragverse-logo.svg"
              alt="RagVerse"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </button>

          {/* Module Nav Links (Desktop) */}
          <nav className="hidden md:flex items-center space-x-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveModule(item.id)}
                  aria-label={`Switch to ${item.label}`}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#FD1843] text-white shadow-sm ring-1 ring-[#FD1843]/30'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Top-Right Area: Visually blank as per requirements */}
          <div className="hidden sm:block w-8" />
        </div>

        {/* Mobile Navigation bar */}
        <div className="md:hidden flex items-center overflow-x-auto py-2 space-x-1.5 border-t border-slate-200/80 no-scrollbar touch-scroll">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveModule(item.id)}
                aria-label={`Switch to ${item.label}`}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-[#FD1843] text-white font-medium shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
