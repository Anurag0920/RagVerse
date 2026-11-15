import React from 'react';
import {
  Video,
  Image as ImageIcon,
  FileText,
  FileSpreadsheet,
  FileCode,
  Wrench,
  ShieldCheck,
  Cpu,
  Zap,
  HardDriveDownload,
  ArrowRight,
  CheckCircle2,
  Lock,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { ActiveModule } from '../types';

interface WelcomePageProps {
  onOpenApp: (tool?: ActiveModule) => void;
}

interface FeatureModuleCard {
  id: ActiveModule;
  title: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  accentGradient: string;
  iconColor: string;
  description: string;
  highlights: string[];
}

export const WelcomePage: React.FC<WelcomePageProps> = ({ onOpenApp }) => {
  const modules: FeatureModuleCard[] = [
    {
      id: 'video',
      title: 'Video Editor',
      badge: 'Pro Engine',
      icon: Video,
      accentGradient: 'from-violet-600 to-indigo-600',
      iconColor: 'text-violet-400',
      description: 'Precision client-side video trimming, aspect-ratio cropping, speed adjustments, and audio synchronization.',
      highlights: [
        'Frame-accurate synchronized seeking & recording',
        'Hardware canvas export with multi-aspect ratio crop',
        'Direct audio track preservation and combination',
        'Strict ObjectURL memory cleanup',
      ],
    },
    {
      id: 'photo',
      title: 'Photo Editor',
      badge: 'Hardware Canvas',
      icon: ImageIcon,
      accentGradient: 'from-sky-500 to-indigo-600',
      iconColor: 'text-sky-400',
      description: 'Responsive raster editing with interactive preset cropping and high-resolution export pipelines.',
      highlights: [
        'Interactive crop: Freeform, 1:1, 16:9, and Circle',
        'Real-time downscaled preview for fluid slider response',
        'Full original resolution preserved during export',
        'Color grading, contrast, saturation, and filters',
      ],
    },
    {
      id: 'pdf',
      title: 'PDF Tools',
      badge: 'Zero-Cloud',
      icon: FileText,
      accentGradient: 'from-amber-500 to-orange-600',
      iconColor: 'text-amber-400',
      description: 'Merge, split, reorder, stamp, and convert documents locally with robust Unicode & font handling.',
      highlights: [
        'Multi-document merging and visual page reordering',
        'Split PDF into individual pages or ranges',
        'Text watermarking and stamping with font fallback',
        'Strict image decoding validation before embedding',
      ],
    },
    {
      id: 'document',
      title: 'Document Converter',
      badge: 'DOMPurify Hardened',
      icon: FileCode,
      accentGradient: 'from-emerald-500 to-teal-600',
      iconColor: 'text-emerald-400',
      description: 'Convert and inspect Markdown, HTML, and DOCX files with strict sanitization and formatted tables.',
      highlights: [
        'Strict DOMPurify sanitization blocking XSS & scripts',
        'Full Markdown support: tables, code blocks, task lists',
        'DOCX to clean HTML / text extraction',
        'Instant copy, export, and secure previewing',
      ],
    },
    {
      id: 'spreadsheet',
      title: 'Spreadsheet Converter',
      badge: 'SheetJS 0.20.3',
      icon: FileSpreadsheet,
      accentGradient: 'from-green-500 to-emerald-600',
      iconColor: 'text-green-400',
      description: 'Inspect, edit, filter, and convert CSV and XLSX workbooks using an optimized paginated virtual grid.',
      highlights: [
        'Bundled official SheetJS 0.20.3 (0 CVE vulnerabilities)',
        'Paginated virtual viewer preventing DOM bloat',
        'Stable-index editing preserving filtered rows',
        'Export to clean CSV, JSON, and formatted XLSX',
      ],
    },
    {
      id: 'utilities',
      title: 'Quick Utilities',
      badge: 'Developer Suite',
      icon: Wrench,
      accentGradient: 'from-fuchsia-500 to-pink-600',
      iconColor: 'text-fuchsia-400',
      description: 'Essential developer tools including WCAG contrast auditor, JSON tree inspector, Base64 encoder, and QR generator.',
      highlights: [
        'Interactive collapsible & searchable JSON tree',
        'Real WCAG 2.1 contrast ratio & multi-color conversion',
        'File-to-Base64 encoder with size verification',
        'Customizable high-resolution QR code generator',
      ],
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-[#070b14] text-slate-100 selection:bg-indigo-500 selection:text-white">
      {/* Top Banner Navigation */}
      <header className="sticky top-0 z-50 bg-[#0d1322]/90 backdrop-blur-md border-b border-slate-800/80 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 ring-1 ring-white/20 shrink-0">
                <Layers className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-100 to-indigo-300 bg-clip-text text-transparent">
                    RagVerse
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                    Release Candidate
                  </span>
                </div>
                <p className="hidden sm:block text-[11px] text-slate-400 font-medium">All-in-One Client-Side Creative & Utility Suite</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>100% Client-Side</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenApp()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white shadow-md shadow-indigo-600/30 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                <span>Launch Studio</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-16 sm:py-24 border-b border-slate-800/60">
        {/* Glow ambient background */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] sm:w-[900px] h-[350px] bg-indigo-600/15 rounded-full blur-[120px] pointer-events-none -z-10" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[250px] bg-purple-600/10 rounded-full blur-[100px] pointer-events-none -z-10" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-700/80 shadow-inner mb-6">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-medium text-slate-300">
              Zero-Cloud Architecture • Complete Data Privacy
            </span>
          </div>

          {/* Headline */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white mb-6 leading-tight">
            The Complete All-in-One <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-indigo-400 via-purple-300 to-pink-400 bg-clip-text text-transparent">
              Creative & Utility Workspace
            </span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-3xl mx-auto text-base sm:text-lg text-slate-300 mb-8 leading-relaxed">
            Edit video, manipulate photos, merge PDFs, convert spreadsheets, transform documents,
            and inspect developer payloads. Every single operation runs 100% inside your browser —
            your files never touch an external server.
          </p>

          {/* Primary CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onOpenApp()}
              className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl text-base font-semibold bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-xl shadow-indigo-600/30 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400"
            >
              <Sparkles className="w-5 h-5 text-indigo-200" />
              <span>Open RagVerse Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#modules"
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 transition-all cursor-pointer"
            >
              <span>Explore 6 Local Modules</span>
            </a>
          </div>

          {/* Privacy Guarantee Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mt-12 pt-8 border-t border-slate-800/80 text-left">
            <div className="bg-slate-900/60 p-3 sm:p-4 rounded-xl border border-slate-800/80">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs mb-1">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>100% Private</span>
              </div>
              <p className="text-[11px] text-slate-400">Zero file uploads, zero trackers, and zero telemetry.</p>
            </div>

            <div className="bg-slate-900/60 p-3 sm:p-4 rounded-xl border border-slate-800/80">
              <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs mb-1">
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span>Hardware Accelerated</span>
              </div>
              <p className="text-[11px] text-slate-400">Canvas & WebAssembly engine for instant manipulation.</p>
            </div>

            <div className="bg-slate-900/60 p-3 sm:p-4 rounded-xl border border-slate-800/80">
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs mb-1">
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>Low Memory Ready</span>
              </div>
              <p className="text-[11px] text-slate-400">Tuned for smooth execution on 3GB RAM mobile devices.</p>
            </div>

            <div className="bg-slate-900/60 p-3 sm:p-4 rounded-xl border border-slate-800/80">
              <div className="flex items-center gap-2 text-sky-400 font-semibold text-xs mb-1">
                <HardDriveDownload className="w-3.5 h-3.5 shrink-0" />
                <span>Offline Capable</span>
              </div>
              <p className="text-[11px] text-slate-400">Works fully offline without continuous connectivity.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Modules Showcase */}
      <section id="modules" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white mb-3">
            Six Dedicated Creative & Conversion Studios
          </h2>
          <p className="text-sm sm:text-base text-slate-400">
            Each module is independently code-split and lazy-loaded to ensure near-instant initial page loads and optimal browser memory utilization.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.id}
                className="group relative flex flex-col justify-between bg-slate-900/70 hover:bg-slate-900/90 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-6 transition-all duration-200 shadow-lg hover:shadow-xl hover:shadow-indigo-500/5"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-tr ${mod.accentGradient} flex items-center justify-center shadow-md ring-1 ring-white/10`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    {mod.badge && (
                      <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700/80">
                        {mod.badge}
                      </span>
                    )}
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-lg font-bold text-white mb-2 group-hover:text-indigo-300 transition-colors">
                    {mod.title}
                  </h3>
                  <p className="text-xs text-slate-400 mb-5 leading-relaxed">
                    {mod.description}
                  </p>

                  {/* Feature Highlights */}
                  <ul className="space-y-2 mb-6">
                    {mod.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Launch Button */}
                <button
                  type="button"
                  onClick={() => onOpenApp(mod.id)}
                  aria-label={`Launch ${mod.title}`}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white transition-all cursor-pointer border border-slate-700/80 hover:border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  <span>Launch {mod.title}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Security & Architecture Audit Summary */}
      <section className="py-12 bg-slate-900/40 border-y border-slate-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-medium mb-4">
            <span>Verified Production Quality</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
            Built for Privacy, Security, and Scalability
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl mx-auto mb-8">
            RagVerse has undergone complete security hardening, DOMPurify XSS mitigation, SheetJS 0.20.3 vulnerability remediation, and WCAG AA accessibility compliance.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-2xl font-bold text-indigo-400 mb-1">0</div>
              <div className="text-[11px] text-slate-400 font-medium">CVE Vulnerabilities</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-2xl font-bold text-emerald-400 mb-1">100%</div>
              <div className="text-[11px] text-slate-400 font-medium">Client-Side Isolation</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-2xl font-bold text-amber-400 mb-1">6/6</div>
              <div className="text-[11px] text-slate-400 font-medium">Fully Functional Tools</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-2xl font-bold text-sky-400 mb-1">&ge; 4.9:1</div>
              <div className="text-[11px] text-slate-400 font-medium">WCAG Contrast Ratio</div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-16 sm:py-20 text-center">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-4">
            Ready to Edit, Convert, and Create?
          </h2>
          <p className="text-sm text-slate-400 mb-8 max-w-xl mx-auto">
            Experience the speed and security of a fully offline-first creative workstation right in your browser.
          </p>
          <button
            type="button"
            onClick={() => onOpenApp()}
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl text-base font-semibold bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-xl shadow-indigo-600/30 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <span>Launch Studio Workspace</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-800/80 bg-[#0a0f1d]/90 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <ShieldCheck className="w-4 h-4" /> Zero-Cloud Privacy (100% Local Processing)
            </span>
          </div>
          <div className="flex items-center gap-3 text-slate-400 font-mono text-[11px]">
            <span>RagVerse v2.4.0 (Release Candidate)</span>
            <span>•</span>
            <span>Client-Side Engine</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
