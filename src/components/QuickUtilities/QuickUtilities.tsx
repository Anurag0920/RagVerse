import React, { useState, useEffect } from 'react';
import {
  Wrench,
  Braces,
  QrCode,
  Binary,
  Link2,
  Hash,
  Palette,
  Key,
  Clock,
  Copy,
  Check,
  Download,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  ArrowRightLeft,
  Upload,
  Image as ImageIcon,
  FileText,
  Search,
  Code,
  ListTree
} from 'lucide-react';
import QRCode from 'qrcode';

type UtilityTab =
  | 'json'
  | 'base64'
  | 'qrcode'
  | 'url'
  | 'hash'
  | 'color'
  | 'uuid'
  | 'time';

// --- COLOR CONVERSION & WCAG UTILITIES ---
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let c = hex.replace(/^#/, '');
  if (c.length === 3) {
    c = c.split('').map(x => x + x).join('');
  }
  const num = parseInt(c, 16);
  if (isNaN(num) || (c.length !== 6 && c.length !== 8)) {
    return { r: 99, g: 102, b: 241 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rNorm = r / 255, gNorm = g / 255, bNorm = b / 255;
  const max = Math.max(rNorm, gNorm, bNorm), min = Math.min(rNorm, gNorm, bNorm);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  const d = max - min;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rNorm: h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0); break;
      case gNorm: h = (bNorm - rNorm) / d + 2; break;
      case bNorm: h = (rNorm - gNorm) / d + 4; break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rNorm = r / 255, gNorm = g / 255, bNorm = b / 255;
  const max = Math.max(rNorm, gNorm, bNorm), min = Math.min(rNorm, gNorm, bNorm);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;
  if (d !== 0) {
    switch (max) {
      case rNorm: h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0); break;
      case gNorm: h = (bNorm - rNorm) / d + 2; break;
      case bNorm: h = (rNorm - gNorm) / d + 4; break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), v: Math.round(v * 100) };
}

function rgbToCmyk(r: number, g: number, b: number): { c: number; m: number; y: number; k: number } {
  const rNorm = r / 255, gNorm = g / 255, bNorm = b / 255;
  const k = 1 - Math.max(rNorm, gNorm, bNorm);
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
  const c = (1 - rNorm - k) / (1 - k);
  const m = (1 - gNorm - k) / (1 - k);
  const y = (1 - bNorm - k) / (1 - k);
  return {
    c: Math.round(c * 100),
    m: Math.round(m * 100),
    y: Math.round(y * 100),
    k: Math.round(k * 100)
  };
}

function getRelativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map(c => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function getContrastRatio(hex1: string, hex2: string): number {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  const l1 = getRelativeLuminance(rgb1.r, rgb1.g, rgb1.b);
  const l2 = getRelativeLuminance(rgb2.r, rgb2.g, rgb2.b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// --- RECURSIVE JSON TREE COMPONENT ---
interface JsonTreeNodeProps {
  name?: string;
  value: any;
  depth: number;
  path: string;
  collapsedPaths: Set<string>;
  toggleCollapse: (path: string) => void;
  searchQuery: string;
}

const JsonTreeNode: React.FC<JsonTreeNodeProps> = ({
  name,
  value,
  depth,
  path,
  collapsedPaths,
  toggleCollapse,
  searchQuery
}) => {
  const isObject = value !== null && typeof value === 'object';
  const isArray = Array.isArray(value);
  const isCollapsed = collapsedPaths.has(path);

  if (isObject) {
    const keys = Object.keys(value);
    const count = keys.length;
    const bracketOpen = isArray ? '[' : '{';
    const bracketClose = isArray ? ']' : '}';

    return (
      <div className="font-mono text-xs leading-relaxed select-text">
        <button
          type="button"
          onClick={() => toggleCollapse(path)}
          aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${name || 'object'} tree node`}
          className="flex items-center gap-1.5 py-0.5 px-1 rounded hover:bg-slate-800/60 cursor-pointer group transition-colors text-left focus:outline-none focus:ring-1 focus:ring-indigo-500 w-full font-mono text-xs"
        >
          <span className="text-slate-400 group-hover:text-indigo-400">
            {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
          {name !== undefined && (
            <span className="text-indigo-300 font-medium">
              "{name}":
            </span>
          )}
          <span className="text-slate-400 font-semibold">{bracketOpen}</span>
          {isCollapsed && (
            <span className="px-1.5 py-0.2 rounded bg-slate-800/80 text-[10px] text-slate-400 font-sans border border-slate-700/60">
              {count} {isArray ? (count === 1 ? 'item' : 'items') : (count === 1 ? 'key' : 'keys')}
            </span>
          )}
          {isCollapsed && <span className="text-slate-400 font-semibold">{bracketClose}</span>}
        </button>

        {!isCollapsed && (
          <div className="pl-4 ml-1.5 border-l border-slate-800/80 space-y-0.5 my-0.5">
            {keys.map((k) => (
              <JsonTreeNode
                key={k}
                name={isArray ? undefined : k}
                value={value[k]}
                depth={depth + 1}
                path={`${path}.${k}`}
                collapsedPaths={collapsedPaths}
                toggleCollapse={toggleCollapse}
                searchQuery={searchQuery}
              />
            ))}
          </div>
        )}

        {!isCollapsed && (
          <div className="pl-5 text-slate-400 font-semibold">
            {bracketClose}
          </div>
        )}
      </div>
    );
  }

  // Primitive Values
  let valColor = 'text-emerald-400';
  let formattedVal = String(value);

  if (typeof value === 'string') {
    valColor = 'text-emerald-400';
    formattedVal = `"${value}"`;
  } else if (typeof value === 'number') {
    valColor = 'text-amber-400';
  } else if (typeof value === 'boolean') {
    valColor = 'text-purple-400';
  } else if (value === null) {
    valColor = 'text-slate-400 italic';
    formattedVal = 'null';
  }

  const isMatched = searchQuery && formattedVal.toLowerCase().includes(searchQuery.toLowerCase());

  return (
    <div className={`flex items-baseline gap-1.5 py-0.5 px-1 font-mono text-xs rounded hover:bg-slate-800/40 ${isMatched ? 'bg-indigo-950/60 ring-1 ring-indigo-500/50' : ''}`}>
      <span className="w-3.5 inline-block" />
      {name !== undefined && (
        <span className="text-indigo-300 font-medium">"{name}":</span>
      )}
      <span className={`${valColor} break-all select-all`}>{formattedVal}</span>
    </div>
  );
};

export const QuickUtilities: React.FC = () => {
  const [activeTab, setActiveTab] = useState<UtilityTab>('json');
  const [copied, setCopied] = useState<string | null>(null);

  const copyText = (text: string, id: string = 'default') => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  // --- 1. JSON FORMATTER & TREE INSPECTOR STATE ---
  const [jsonInput, setJsonInput] = useState<string>(
    JSON.stringify(
      {
        project: "RagVerse All-in-One Studio",
        version: "2.4.0",
        engine: "React + Vite + Tailwind CSS",
        status: "Production Ready",
        privacy: {
          clientSideOnly: true,
          offlineCapable: true,
          zeroTelemetry: true
        },
        modules: [
          { name: "Video Editor", capabilities: ["Trim", "Filter", "Crop", "Speed", "Audio Preserve"] },
          { name: "Photo Editor", capabilities: ["Adjustments", "Presets", "Interactive Crop", "Text/Stickers"] },
          { name: "PDF Tools", capabilities: ["Merge", "Split", "Rotate", "Watermark", "Image-to-PDF"] },
          { name: "Document Converter", capabilities: ["Markdown to HTML", "HTML to MD", "Tables", "Unicode PDF"] },
          { name: "Spreadsheet Converter", capabilities: ["CSV", "Excel", "Data Filtering", "Stable Row Editing"] },
          { name: "Quick Utilities", capabilities: ["JSON Tree Inspector", "File to Base64", "Color Studio WCAG"] }
        ],
        metrics: {
          clientSideScore: 100,
          privacyGuarantee: "100% Zero-Cloud Storage"
        }
      },
      null,
      2
    )
  );
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonValid, setJsonValid] = useState<boolean>(true);
  const [jsonView, setJsonView] = useState<'code' | 'tree'>('code');
  const [parsedJsonObject, setParsedJsonObject] = useState<any>(null);
  const [collapsedPaths, setCollapsedPaths] = useState<Set<string>>(new Set());
  const [treeSearchQuery, setTreeSearchQuery] = useState<string>('');

  const parseAndSyncJson = (text: string) => {
    try {
      const parsed = JSON.parse(text);
      setParsedJsonObject(parsed);
      setJsonError(null);
      setJsonValid(true);
    } catch (err: any) {
      setJsonError(err.message);
      setJsonValid(false);
      setParsedJsonObject(null);
    }
  };

  useEffect(() => {
    parseAndSyncJson(jsonInput);
  }, [jsonInput]);

  const formatJson = (spaces: number = 2) => {
    try {
      const parsed = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed, null, spaces));
      setJsonError(null);
      setJsonValid(true);
    } catch (err: any) {
      setJsonError(err.message);
      setJsonValid(false);
    }
  };

  const minifyJson = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed));
      setJsonError(null);
      setJsonValid(true);
    } catch (err: any) {
      setJsonError(err.message);
      setJsonValid(false);
    }
  };

  const toggleCollapsePath = (path: string) => {
    setCollapsedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const expandAllTree = () => {
    setCollapsedPaths(new Set());
  };

  const collapseAllTree = () => {
    if (!parsedJsonObject) return;
    const paths = new Set<string>();
    const gatherPaths = (obj: any, currentPath: string) => {
      if (obj !== null && typeof obj === 'object') {
        paths.add(currentPath);
        Object.keys(obj).forEach((k) => gatherPaths(obj[k], `${currentPath}.${k}`));
      }
    };
    gatherPaths(parsedJsonObject, 'root');
    setCollapsedPaths(paths);
  };

  // --- 2. BASE64 TOOL (TEXT & FILE CONVERSION) ---
  const [b64SubTab, setB64SubTab] = useState<'text' | 'file'>('text');
  const [b64Input, setB64Input] = useState<string>('RagVerse: High performance client-side creative suite.');
  const [b64Output, setB64Output] = useState<string>('');
  const [b64Mode, setB64Mode] = useState<'encode' | 'decode'>('encode');

  // File to Base64 states
  const [fileB64, setFileB64] = useState<{
    fileName: string;
    fileSize: number;
    mimeType: string;
    dataUrl: string;
    rawB64: string;
    previewUrl?: string;
  } | null>(null);
  const [fileB64Error, setFileB64Error] = useState<string | null>(null);
  const [isFileConverting, setIsFileConverting] = useState<boolean>(false);

  const processBase64 = (text: string, mode: 'encode' | 'decode') => {
    try {
      if (mode === 'encode') {
        setB64Output(btoa(unescape(encodeURIComponent(text))));
      } else {
        setB64Output(decodeURIComponent(escape(atob(text))));
      }
    } catch (e: any) {
      setB64Output('Invalid Base64 input.');
    }
  };

  useEffect(() => {
    processBase64(b64Input, b64Mode);
  }, [b64Input, b64Mode]);

  const handleBase64FileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 15MB file size limit for memory safety on mobile & low-end Android
    const maxSizeBytes = 15 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setFileB64Error(`File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds 15 MB limit. Please select a smaller file.`);
      setFileB64(null);
      return;
    }

    setFileB64Error(null);
    setIsFileConverting(true);

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const rawBase64 = result.includes(',') ? result.split(',')[1] : result;
      setFileB64({
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        dataUrl: result,
        rawB64: rawBase64,
        previewUrl: file.type.startsWith('image/') ? result : undefined
      });
      setIsFileConverting(false);
    };
    reader.onerror = () => {
      setFileB64Error('Error reading uploaded file.');
      setIsFileConverting(false);
    };
    reader.readAsDataURL(file);
  };

  // --- 3. QR CODE STATE ---
  const [qrText, setQrText] = useState<string>('https://antigravity.google');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrColor, setQrColor] = useState<string>('#6366f1');
  const [qrBg, setQrBg] = useState<string>('#ffffff');

  const generateQr = async (text: string, fg: string, bg: string) => {
    try {
      const url = await QRCode.toDataURL(text, {
        width: 320,
        margin: 2,
        color: { dark: fg, light: bg },
      });
      setQrDataUrl(url);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    generateQr(qrText, qrColor, qrBg);
  }, [qrText, qrColor, qrBg]);

  // --- 4. URL STATE ---
  const [urlInput, setUrlInput] = useState<string>('https://ragverse.local/studio?tab=video&speed=1.5&filter=vivid#timeline');
  const [urlParsed, setUrlParsed] = useState<any>(null);

  const parseUrl = (urlString: string) => {
    try {
      const parsed = new URL(urlString);
      const params: Record<string, string> = {};
      parsed.searchParams.forEach((v, k) => {
        params[k] = v;
      });
      setUrlParsed({
        protocol: parsed.protocol,
        host: parsed.host,
        pathname: parsed.pathname,
        params,
        hash: parsed.hash,
      });
    } catch (e) {
      setUrlParsed(null);
    }
  };

  useEffect(() => {
    parseUrl(urlInput);
  }, [urlInput]);

  // --- 5. HASH GENERATOR STATE ---
  const [hashInput, setHashInput] = useState<string>('RagVerse Secure Hash');
  const [hashes, setHashes] = useState<Record<string, string>>({});

  const computeHashes = async (str: string) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(str);

    const hashBuffer256 = await crypto.subtle.digest('SHA-256', data);
    const hashArray256 = Array.from(new Uint8Array(hashBuffer256));
    const sha256 = hashArray256.map(b => b.toString(16).padStart(2, '0')).join('');

    const hashBuffer1 = await crypto.subtle.digest('SHA-1', data);
    const hashArray1 = Array.from(new Uint8Array(hashBuffer1));
    const sha1 = hashArray1.map(b => b.toString(16).padStart(2, '0')).join('');

    const hashBuffer512 = await crypto.subtle.digest('SHA-512', data);
    const hashArray512 = Array.from(new Uint8Array(hashBuffer512));
    const sha512 = hashArray512.map(b => b.toString(16).padStart(2, '0')).join('');

    setHashes({
      'SHA-256': sha256,
      'SHA-1': sha1,
      'SHA-512': sha512,
    });
  };

  useEffect(() => {
    computeHashes(hashInput);
  }, [hashInput]);

  // --- 6. COLOR STUDIO STATE & WCAG CONTRAST ---
  const [fgColor, setFgColor] = useState<string>('#FFFFFF');
  const [bgColor, setBgColor] = useState<string>('#6366F1');

  const rgb = hexToRgb(bgColor);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
  const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);
  const contrastRatio = getContrastRatio(fgColor, bgColor);

  // WCAG Criteria Checkers
  const isAANormal = contrastRatio >= 4.5;
  const isAALarge = contrastRatio >= 3.0;
  const isAAANormal = contrastRatio >= 7.0;
  const isAAALarge = contrastRatio >= 4.5;
  const isUIComponents = contrastRatio >= 3.0;

  const swapColors = () => {
    const temp = fgColor;
    setFgColor(bgColor);
    setBgColor(temp);
  };

  // --- 7. UUID GENERATOR STATE ---
  const [uuidList, setUuidList] = useState<string[]>([crypto.randomUUID()]);
  const generateMoreUuids = (count: number = 5) => {
    const list = Array.from({ length: count }, () => crypto.randomUUID());
    setUuidList(list);
  };

  // --- 8. TIME CONVERTER STATE ---
  const [timestampInput, setTimestampInput] = useState<string>(Math.floor(Date.now() / 1000).toString());

  const tabs = [
    { id: 'json' as UtilityTab, label: 'JSON Studio', icon: Braces, highlight: true },
    { id: 'base64' as UtilityTab, label: 'Base64 Tool', icon: Binary },
    { id: 'qrcode' as UtilityTab, label: 'QR Generator', icon: QrCode },
    { id: 'url' as UtilityTab, label: 'URL Parser', icon: Link2 },
    { id: 'hash' as UtilityTab, label: 'Hash & Crypto', icon: Hash },
    { id: 'color' as UtilityTab, label: 'Color Studio & WCAG', icon: Palette },
    { id: 'uuid' as UtilityTab, label: 'UUIDs', icon: Key },
    { id: 'time' as UtilityTab, label: 'Timestamp', icon: Clock },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Wrench className="w-5 h-5 text-indigo-400" />
            Quick Utilities & Developer Studio
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Essential client-side tools: Collapsible JSON Tree Inspector, File-to-Base64 Suite, WCAG Color Studio, and Cryptographic utilities.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium px-3 py-1 rounded-xl bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Client-Side Only
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800/80 touch-scroll no-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2.5 min-h-[40px] rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white font-semibold shadow-md shadow-indigo-600/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.highlight && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              )}
            </button>
          );
        })}
      </div>

      {/* --- 1. JSON STUDIO TAB --- */}
      {activeTab === 'json' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                JSON Formatter, Validator & Collapsible Tree
                {jsonValid ? (
                  <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-normal">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Valid JSON
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[11px] text-rose-400 font-normal">
                    <AlertCircle className="w-3.5 h-3.5" /> Syntax Error
                  </span>
                )}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl overflow-hidden border border-slate-800 text-xs bg-slate-950 p-0.5">
                <button
                  onClick={() => setJsonView('code')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                    jsonView === 'code' ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" /> Raw Code
                </button>
                <button
                  onClick={() => setJsonView('tree')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                    jsonView === 'tree' ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ListTree className="w-3.5 h-3.5" /> Tree Inspector
                </button>
              </div>

              {jsonView === 'code' ? (
                <>
                  <button
                    onClick={() => formatJson(2)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer"
                  >
                    2 Spaces
                  </button>
                  <button
                    onClick={() => formatJson(4)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer"
                  >
                    4 Spaces
                  </button>
                  <button
                    onClick={minifyJson}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer"
                  >
                    Minify
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={expandAllTree}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer"
                  >
                    Expand All
                  </button>
                  <button
                    onClick={collapseAllTree}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer"
                  >
                    Collapse All
                  </button>
                </>
              )}

              <button
                onClick={() => copyText(jsonInput, 'json')}
                aria-label="Copy formatted JSON to clipboard"
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                {copied === 'json' ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === 'json' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {jsonError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-mono">
              <strong>Error:</strong> {jsonError}
            </div>
          )}

          {jsonView === 'code' ? (
            <div className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
              <textarea
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                aria-label="JSON code editor"
                rows={18}
                className="w-full p-4 bg-transparent font-mono text-xs text-indigo-300 leading-relaxed focus:outline-none resize-y"
              />
            </div>
          ) : (
            <div className="bg-slate-950 rounded-xl border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={treeSearchQuery}
                    onChange={(e) => setTreeSearchQuery(e.target.value)}
                    aria-label="Search JSON tree keys or values"
                    placeholder="Search keys or values..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <span className="text-[11px] text-slate-400">
                  Click any object or array to collapse/expand
                </span>
              </div>

              {parsedJsonObject ? (
                <div className="p-2 overflow-auto max-h-[500px]">
                  <JsonTreeNode
                    name="root"
                    value={parsedJsonObject}
                    depth={0}
                    path="root"
                    collapsedPaths={collapsedPaths}
                    toggleCollapse={toggleCollapsePath}
                    searchQuery={treeSearchQuery}
                  />
                </div>
              ) : (
                <div className="text-center py-10 text-slate-400 text-xs">
                  Invalid JSON. Correct syntax errors in Raw Code view to inspect tree.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* --- 2. BASE64 TOOL (TEXT & FILE CONVERSION) --- */}
      {activeTab === 'base64' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Base64 Converter & File Encoder</h3>
              <p className="text-xs text-slate-400 mt-0.5">Encode/decode plain text or convert binary files (Images, Documents, Audio) to Base64 data URIs.</p>
            </div>

            <div className="flex rounded-xl overflow-hidden border border-slate-800 text-xs bg-slate-950 p-0.5">
              <button
                onClick={() => setB64SubTab('text')}
                className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                  b64SubTab === 'text' ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Text Base64
              </button>
              <button
                onClick={() => setB64SubTab('file')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                  b64SubTab === 'file' ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Upload className="w-3.5 h-3.5" /> File to Base64
              </button>
            </div>
          </div>

          {b64SubTab === 'text' ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Mode:</span>
                <div className="flex rounded-lg overflow-hidden border border-slate-800 text-xs bg-slate-950 p-0.5">
                  <button
                    onClick={() => {
                      setB64Mode('encode');
                      processBase64(b64Input, 'encode');
                    }}
                    className={`px-3 py-1 rounded font-semibold cursor-pointer ${b64Mode === 'encode' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                  >
                    Encode
                  </button>
                  <button
                    onClick={() => {
                      setB64Mode('decode');
                      processBase64(b64Input, 'decode');
                    }}
                    className={`px-3 py-1 rounded font-semibold cursor-pointer ${b64Mode === 'decode' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}
                  >
                    Decode
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs text-slate-400">Input Text</label>
                  <textarea
                    value={b64Input}
                    onChange={(e) => {
                      setB64Input(e.target.value);
                      processBase64(e.target.value, b64Mode);
                    }}
                    rows={8}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-white focus:outline-none focus:border-indigo-500 resize-y"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Output Result</span>
                    <button
                      onClick={() => copyText(b64Output, 'b64')}
                      aria-label="Copy Base64 output text"
                      className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
                    >
                      {copied === 'b64' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copied === 'b64' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <textarea
                    value={b64Output}
                    readOnly
                    aria-label="Base64 output result"
                    rows={8}
                    className="w-full bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-xs font-mono text-emerald-400 focus:outline-none resize-y"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-2 border-dashed border-slate-800 rounded-2xl p-6 text-center hover:border-indigo-500/50 transition-colors bg-slate-950/40">
                <input
                  type="file"
                  id="b64FileInput"
                  onChange={handleBase64FileUpload}
                  className="hidden"
                />
                <label
                  htmlFor="b64FileInput"
                  className="flex flex-col items-center justify-center gap-2 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-semibold text-white">Click or Drag & Drop a file to convert</div>
                  <div className="text-xs text-slate-400">Supports Images, Documents, Audio, PDF (Max 15MB for browser performance)</div>
                </label>
              </div>

              {fileB64Error && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{fileB64Error}</span>
                </div>
              )}

              {isFileConverting && (
                <div className="text-center py-6 text-indigo-400 text-xs animate-pulse">
                  Converting file to Base64 in local memory...
                </div>
              )}

              {fileB64 && (
                <div className="bg-slate-950 rounded-2xl border border-slate-800 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
                    <div className="flex items-center gap-3">
                      {fileB64.previewUrl ? (
                        <img
                          src={fileB64.previewUrl}
                          alt="File Preview"
                          className="w-14 h-14 object-cover rounded-xl border border-slate-800 shadow-md"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-indigo-400">
                          <FileText className="w-7 h-7" />
                        </div>
                      )}
                      <div>
                        <div className="text-sm font-bold text-white break-all">{fileB64.fileName}</div>
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-1 font-mono">
                          <span>{(fileB64.fileSize / 1024).toFixed(1)} KB</span>
                          <span>•</span>
                          <span className="text-indigo-400">{fileB64.mimeType}</span>
                          <span>•</span>
                          <span>{fileB64.dataUrl.length.toLocaleString()} chars</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => copyText(fileB64.dataUrl, 'dataUrl')}
                        aria-label="Copy Data URI string to clipboard"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer shadow-md shadow-indigo-600/20"
                      >
                        {copied === 'dataUrl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied === 'dataUrl' ? 'Copied Data URI' : 'Copy Data URI'}
                      </button>

                      <button
                        onClick={() => copyText(fileB64.rawB64, 'rawB64')}
                        aria-label="Copy raw Base64 string to clipboard"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer"
                      >
                        {copied === 'rawB64' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied === 'rawB64' ? 'Copied Raw' : 'Copy Raw Base64'}
                      </button>

                      {fileB64.previewUrl && (
                        <button
                          onClick={() => copyText(`<img src="${fileB64.dataUrl}" alt="${fileB64.fileName}" />`, 'htmlSnippet')}
                          aria-label="Copy HTML image tag snippet"
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer"
                        >
                          {copied === 'htmlSnippet' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ImageIcon className="w-3.5 h-3.5" />}
                          Copy &lt;img&gt;
                        </button>
                      )}

                      <a
                        href={`data:text/plain;charset=utf-8,${encodeURIComponent(fileB64.dataUrl)}`}
                        download={`${fileB64.fileName}.base64.txt`}
                        aria-label="Download Base64 text file"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download .txt
                      </a>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400">Data URI String Preview (truncated):</label>
                    <textarea
                      value={fileB64.dataUrl}
                      readOnly
                      rows={5}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs font-mono text-indigo-300 focus:outline-none resize-none select-all"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* --- 3. QR CODE TAB --- */}
      {activeTab === 'qrcode' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-white">QR Code Generator</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Target URL or Plain Text</label>
                <input
                  type="text"
                  value={qrText}
                  onChange={(e) => setQrText(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Code Color</label>
                  <input
                    type="color"
                    value={qrColor}
                    onChange={(e) => setQrColor(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-700 bg-transparent cursor-pointer"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Background</label>
                  <input
                    type="color"
                    value={qrBg}
                    onChange={(e) => setQrBg(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-700 bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              <a
                href={qrDataUrl}
                download="ragverse-qr.png"
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center justify-center gap-2 mt-4 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download QR Code (PNG)
              </a>
            </div>

            <div className="flex justify-center p-6 bg-slate-950/80 rounded-2xl border border-slate-800">
              {qrDataUrl && (
                <img src={qrDataUrl} alt="QR Code" className="w-56 h-56 rounded-xl shadow-lg" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- 4. URL PARSER TAB --- */}
      {activeTab === 'url' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-white">URL Inspector & Query Parameter Extractor</h3>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white"
          />

          {urlParsed && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Protocol & Host</span>
                <div className="font-mono text-indigo-400 mt-1">{urlParsed.protocol} //{urlParsed.host}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Path</span>
                <div className="font-mono text-white mt-1">{urlParsed.pathname}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Hash Anchor</span>
                <div className="font-mono text-pink-400 mt-1">{urlParsed.hash || 'None'}</div>
              </div>
            </div>
          )}

          {urlParsed?.params && Object.keys(urlParsed.params).length > 0 && (
            <div className="bg-slate-950 rounded-xl border border-slate-800 p-4 space-y-2">
              <span className="text-xs font-semibold text-slate-300">Extracted Query Parameters</span>
              <div className="divide-y divide-slate-800 text-xs font-mono">
                {Object.entries(urlParsed.params).map(([k, v]: any) => (
                  <div key={k} className="py-1.5 flex justify-between">
                    <span className="text-indigo-400">{k}</span>
                    <span className="text-slate-300">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- 5. HASH & CRYPTO TAB --- */}
      {activeTab === 'hash' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-white">Cryptographic Checksum & Hash Generator</h3>
          <input
            type="text"
            value={hashInput}
            onChange={(e) => setHashInput(e.target.value)}
            aria-label="Input text to hash"
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
          />

          <div className="space-y-3">
            {Object.entries(hashes).map(([algo, hStr]) => (
              <div key={algo} className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs">
                <div className="flex justify-between text-slate-400 mb-1">
                  <span className="font-semibold text-indigo-300">{algo}</span>
                  <button
                    onClick={() => copyText(hStr, algo)}
                    aria-label={`Copy ${algo} hash to clipboard`}
                    className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    {copied === algo ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <div className="font-mono text-slate-300 break-all select-all">{hStr}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- 6. COLOR STUDIO & WCAG CONTRAST TAB --- */}
      {activeTab === 'color' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-indigo-400" />
                Color Studio & WCAG 2.1 Contrast Suite
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Real relative-luminance contrast calculations and instant HEX, RGB, HSL, HSV, and CMYK conversions.</p>
            </div>

            <button
              onClick={swapColors}
              aria-label="Swap foreground and background colors"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer self-start sm:self-auto"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-400" />
              Swap Foreground & Background
            </button>
          </div>

          {/* Color Pickers & Contrast Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Foreground */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Foreground (Text / Icon)</span>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value.toUpperCase())}
                  aria-label="Pick foreground color"
                  className="w-12 h-12 rounded-xl border border-slate-700 bg-transparent cursor-pointer"
                />
                <div className="flex-1">
                  <input
                    type="text"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    aria-label="Foreground HEX color value"
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-indigo-500 uppercase"
                  />
                </div>
              </div>
            </div>

            {/* Background */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Background (Canvas)</span>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value.toUpperCase())}
                  aria-label="Pick background color"
                  className="w-12 h-12 rounded-xl border border-slate-700 bg-transparent cursor-pointer"
                />
                <div className="flex-1">
                  <input
                    type="text"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    aria-label="Background HEX color value"
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-indigo-500 uppercase"
                  />
                </div>
              </div>
            </div>

            {/* Contrast Ratio Result */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">WCAG Contrast Ratio</span>
              <div className="my-1">
                <div className="text-3xl font-black font-mono text-white flex items-baseline gap-1.5">
                  {contrastRatio.toFixed(2)}
                  <span className="text-base text-slate-400 font-sans font-normal">: 1</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {isAAANormal ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Pass AAA
                  </span>
                ) : isAANormal ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    Pass AA
                  </span>
                ) : isAALarge ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Pass AA (Large Only)
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    Fail Low Contrast
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* WCAG Compliance Matrix Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className={`p-3 rounded-xl border text-center ${isAANormal ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
              <div className="text-[10px] uppercase font-semibold text-slate-400">AA Normal Text</div>
              <div className="text-xs font-bold mt-1">{isAANormal ? 'PASS (≥ 4.5)' : 'FAIL (< 4.5)'}</div>
            </div>

            <div className={`p-3 rounded-xl border text-center ${isAALarge ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
              <div className="text-[10px] uppercase font-semibold text-slate-400">AA Large Text</div>
              <div className="text-xs font-bold mt-1">{isAALarge ? 'PASS (≥ 3.0)' : 'FAIL (< 3.0)'}</div>
            </div>

            <div className={`p-3 rounded-xl border text-center ${isAAANormal ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
              <div className="text-[10px] uppercase font-semibold text-slate-400">AAA Normal Text</div>
              <div className="text-xs font-bold mt-1">{isAAANormal ? 'PASS (≥ 7.0)' : 'FAIL (< 7.0)'}</div>
            </div>

            <div className={`p-3 rounded-xl border text-center ${isAAALarge ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
              <div className="text-[10px] uppercase font-semibold text-slate-400">AAA Large Text</div>
              <div className="text-xs font-bold mt-1">{isAAALarge ? 'PASS (≥ 4.5)' : 'FAIL (< 4.5)'}</div>
            </div>

            <div className={`p-3 rounded-xl border text-center ${isUIComponents ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
              <div className="text-[10px] uppercase font-semibold text-slate-400">UI / Graphics</div>
              <div className="text-xs font-bold mt-1">{isUIComponents ? 'PASS (≥ 3.0)' : 'FAIL (< 3.0)'}</div>
            </div>
          </div>

          {/* Live WCAG Visual Preview */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-400">Live Typography & UI Contrast Preview:</span>
            <div
              style={{ backgroundColor: bgColor, color: fgColor }}
              className="p-6 rounded-2xl shadow-xl transition-colors space-y-4 border border-slate-700/50"
            >
              <div>
                <h4 className="text-xl font-bold leading-tight">RagVerse Design Typography (Large 18pt+)</h4>
                <p className="text-sm mt-1 opacity-90 leading-relaxed">
                  Normal body paragraph text: The quick brown fox jumps over the lazy dog. Real-time WCAG 2.1 compliance verification.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  style={{ borderColor: fgColor, color: fgColor }}
                  className="px-4 py-1.5 rounded-xl border text-xs font-bold pointer-events-none"
                >
                  Interactive Button
                </button>
                <span
                  style={{ borderColor: fgColor }}
                  className="px-3 py-1 rounded-full text-xs font-medium border opacity-80"
                >
                  UI Status Tag
                </span>
              </div>
            </div>
          </div>

          {/* Multi-Format Color Conversions */}
          <div className="space-y-3">
            <span className="text-xs font-semibold text-slate-300">Background Color Conversions (HEX, RGB, HSL, HSV, CMYK):</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              {/* HEX */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">HEX</span>
                  <div className="font-mono text-white mt-0.5">{bgColor.toUpperCase()}</div>
                </div>
                <button
                  onClick={() => copyText(bgColor.toUpperCase(), 'hex')}
                  aria-label="Copy HEX color code"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {copied === 'hex' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* RGB */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">RGB</span>
                  <div className="font-mono text-white mt-0.5">{`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`}</div>
                </div>
                <button
                  onClick={() => copyText(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`, 'rgb')}
                  aria-label="Copy RGB color code"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {copied === 'rgb' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* HSL */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">HSL</span>
                  <div className="font-mono text-white mt-0.5">{`hsl(${hsl.h}°, ${hsl.s}%, ${hsl.l}%)`}</div>
                </div>
                <button
                  onClick={() => copyText(`hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`, 'hsl')}
                  aria-label="Copy HSL color code"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {copied === 'hsl' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* HSV */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">HSV</span>
                  <div className="font-mono text-white mt-0.5">{`hsv(${hsv.h}°, ${hsv.s}%, ${hsv.v}%)`}</div>
                </div>
                <button
                  onClick={() => copyText(`hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`, 'hsv')}
                  aria-label="Copy HSV color code"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {copied === 'hsv' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* CMYK */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">CMYK</span>
                  <div className="font-mono text-white mt-0.5">{`cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`}</div>
                </div>
                <button
                  onClick={() => copyText(`cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`, 'cmyk')}
                  aria-label="Copy CMYK color code"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {copied === 'cmyk' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- 7. UUID GENERATOR TAB --- */}
      {activeTab === 'uuid' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">UUID v4 Unique Identifier Generator</h3>
            <button
              onClick={() => generateMoreUuids(5)}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              Generate 5 More
            </button>
          </div>

          <div className="space-y-2">
            {uuidList.map((id, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-indigo-300">
                <span>{id}</span>
                <button
                  onClick={() => copyText(id, id)}
                  aria-label={`Copy UUID ${id} to clipboard`}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {copied === id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- 8. TIME CONVERTER TAB --- */}
      {activeTab === 'time' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-white">Unix Timestamp Converter</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <label className="text-slate-400">Epoch Timestamp (Seconds)</label>
              <input
                type="text"
                value={timestampInput}
                onChange={(e) => setTimestampInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono"
              />
              <button
                onClick={() => setTimestampInput(Math.floor(Date.now() / 1000).toString())}
                className="text-[11px] text-indigo-400 hover:underline cursor-pointer"
              >
                Set Current Timestamp
              </button>
            </div>

            <div className="space-y-2 bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div>
                <span className="text-[10px] text-slate-400 uppercase">Local Time</span>
                <div className="font-mono text-white mt-0.5">
                  {new Date(parseInt(timestampInput) * 1000).toLocaleString()}
                </div>
              </div>
              <div className="pt-2">
                <span className="text-[10px] text-slate-400 uppercase">UTC ISO 8601</span>
                <div className="font-mono text-emerald-400 mt-0.5">
                  {new Date(parseInt(timestampInput) * 1000).toISOString()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
