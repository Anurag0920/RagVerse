import React from 'react';
import {
  Image as ImageIcon,
  Video,
  FileText,
  FileCode,
  QrCode,
  ArrowRight
} from 'lucide-react';
import type { ActiveModule } from '../types';

interface WelcomePageProps {
  onOpenApp: (tool?: ActiveModule) => void;
}

interface ToolCard {
  id: ActiveModule;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

export const WelcomePage: React.FC<WelcomePageProps> = ({ onOpenApp }) => {
  const tools: ToolCard[] = [
    {
      id: 'photo',
      title: 'Photo Editor',
      icon: ImageIcon,
      description: 'Crop with interactive overlay, resize dimensions, adjust colors, and export high-resolution photos.'
    },
    {
      id: 'video',
      title: 'Video Editor',
      icon: Video,
      description: 'Trim clips, crop to 9:16 vertical Reels and Shorts, adjust speed, and export local video clips.'
    },
    {
      id: 'pdf',
      title: 'PDF Editor',
      icon: FileText,
      description: 'Organize pages, merge, split, stamp annotations, add page numbers, and draw electronic signatures.'
    },
    {
      id: 'document',
      title: 'Document Converter & Editor',
      icon: FileCode,
      description: 'Convert between PDF, Word (.docx), Excel (.xlsx), HTML, CSV, and Markdown without server uploads.'
    },
    {
      id: 'qr',
      title: 'QR Generator',
      icon: QrCode,
      description: 'Create custom QR codes for website URLs, plain text, Wi-Fi connections, and vCard contact cards.'
    }
  ];

  return (
    <div className="flex flex-col min-h-screen bg-[#FFF9FA] text-slate-900">
      {/* Header */}
      <header className="border-b border-rose-100/80 bg-[#FFF9FA]/90 sticky top-0 z-50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center">
            <img
              src="/ragverse-logo.svg"
              alt="RagVerse"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </div>

          {/* Header right spacer - duplicate Let's Dive In CTA removed as per requirements */}
          <div className="w-8" />
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-16 sm:py-20 md:py-24 border-b border-rose-100/80 bg-white/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-left">
          <h1 className="hero-heading-brush text-5xl sm:text-6xl md:text-7xl font-normal leading-tight mb-4 sm:mb-5 select-none">
            <span className="text-slate-900">Rag</span><span className="text-[#FD1843]">Verse</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed mb-8 sm:mb-10">
            Simple, private photo and video editing, PDF management, document conversions, and custom QR generation directly in your browser. All files are processed locally on your device.
          </p>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onOpenApp('photo')}
              className="inline-flex items-center justify-center px-6 py-3 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-[#FFF9FA] text-sm font-semibold tracking-tight shadow-sm hover:shadow transition-colors focus:outline-none focus:ring-2 focus:ring-[#FD1843] focus:ring-offset-2 focus:ring-offset-white cursor-pointer active:bg-[#c90f33]"
            >
              Let's Dive In
            </button>
            <p className="text-xs text-slate-500">
              Your files. Your control. Privacy comes first.
            </p>
          </div>
        </div>
      </section>

      {/* Tools Grid */}
      <section className="py-12 sm:py-16 max-w-6xl mx-auto px-4 sm:px-6 w-full flex-1">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-6">
          Available Tools
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tools.map((t) => {
            const Icon = t.icon;
            return (
              <div
                key={t.id}
                className="flex flex-col justify-between rounded-xl p-5 border border-slate-200 bg-white hover:border-[#FD1843]/40 hover:shadow-md hover:shadow-[#FD1843]/5 transition-all duration-150"
              >
                <div>
                  <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-100/80 text-[#FD1843] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-1.5">
                    {t.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mb-6">
                    {t.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenApp(t.id)}
                  aria-label={`Open ${t.title}`}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <span>Open Tool</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-6 bg-[#FFF9FA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-center text-xs text-slate-500 text-center">
          <p>
            Designed & Created by Anurag Chaudhary, with love 💙
          </p>
        </div>
      </footer>
    </div>
  );
};
