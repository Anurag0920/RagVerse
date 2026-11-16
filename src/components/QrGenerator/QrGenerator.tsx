import React, { useState } from 'react';
import {
  QrCode,
  Download,
  Copy,
  Check,
  Globe,
  FileText,
  Wifi,
  User,
  Image as ImageIcon,
  Info,
  RefreshCw,
  AlertCircle,
  Upload
} from 'lucide-react';
import QRCode from 'qrcode';
import { parseVcfContent, type ParsedContact } from '../../utils/vcfParser';
import { ToolBackButton } from '../common/ToolBackButton';

type QrContentType = 'url' | 'text' | 'wifi' | 'contact' | 'image-url';
type ContactMode = 'manual' | 'vcf';

export interface QrGeneratorProps {
  onBack?: () => void;
}

export const QrGenerator: React.FC<QrGeneratorProps> = ({ onBack }) => {
  const [contentType, setContentType] = useState<QrContentType>('url');

  // Input states
  const [urlInput, setUrlInput] = useState<string>('');
  const [textInput, setTextInput] = useState<string>('');

  // Wi-Fi states
  const [wifiSsid, setWifiSsid] = useState<string>('');
  const [wifiPassword, setWifiPassword] = useState<string>('');
  const [wifiEncryption, setWifiEncryption] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiHidden, setWifiHidden] = useState<boolean>(false);

  // Contact / vCard states
  const [contactMode, setContactMode] = useState<ContactMode>('manual');
  const [contactName, setContactName] = useState<string>('');
  const [contactTitle, setContactTitle] = useState<string>('');
  const [contactOrg, setContactOrg] = useState<string>('');
  const [contactPhone, setContactPhone] = useState<string>('');
  const [contactEmail, setContactEmail] = useState<string>('');
  const [contactUrl, setContactUrl] = useState<string>('');
  const [contactAddress, setContactAddress] = useState<string>('');

  // VCF file upload state
  const [vcfFileName, setVcfFileName] = useState<string | null>(null);
  const [parsedContacts, setParsedContacts] = useState<ParsedContact[]>([]);
  const [selectedContactIndex, setSelectedContactIndex] = useState<number>(0);
  const [vcfSuccessMsg, setVcfSuccessMsg] = useState<string | null>(null);

  // Image URL state (Strictly URL-only as requested)
  const [imageUrlInput, setImageUrlInput] = useState<string>('');

  // Styling & Options
  const [fgColor, setFgColor] = useState<string>('#090d16');
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [correctionLevel, setCorrectionLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [qrSize, setQrSize] = useState<number>(320);

  // Generated results
  const [qrPngUrl, setQrPngUrl] = useState<string | null>(null);
  const [qrSvgString, setQrSvgString] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Build payload string based on active content type
  const buildPayload = (): string => {
    switch (contentType) {
      case 'url':
        return urlInput.trim();
      case 'text':
        return textInput.trim();
      case 'wifi': {
        if (!wifiSsid.trim()) return '';
        const enc = wifiEncryption === 'nopass' ? '' : wifiEncryption;
        return `WIFI:S:${wifiSsid.trim()};T:${enc};P:${wifiPassword};H:${wifiHidden ? 'true' : 'false'};;`;
      }
      case 'contact': {
        if (!contactName.trim() && !contactPhone.trim() && !contactEmail.trim()) return '';
        let vcard = 'BEGIN:VCARD\nVERSION:3.0\n';
        if (contactName.trim()) vcard += `FN:${contactName.trim()}\n`;
        if (contactTitle.trim()) vcard += `TITLE:${contactTitle.trim()}\n`;
        if (contactOrg.trim()) vcard += `ORG:${contactOrg.trim()}\n`;
        if (contactPhone.trim()) vcard += `TEL:${contactPhone.trim()}\n`;
        if (contactEmail.trim()) vcard += `EMAIL:${contactEmail.trim()}\n`;
        if (contactUrl.trim()) vcard += `URL:${contactUrl.trim()}\n`;
        if (contactAddress.trim()) vcard += `ADR:;;${contactAddress.trim()};;;;\n`;
        vcard += 'END:VCARD';
        return vcard;
      }
      case 'image-url':
        return imageUrlInput.trim();
      default:
        return '';
    }
  };

  const handleVcfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.vcf') && !file.type.includes('vcard')) {
      setErrorMsg('Please select a valid .vcf (vCard) contact file.');
      return;
    }

    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const contacts = parseVcfContent(content);

        setParsedContacts(contacts);
        setSelectedContactIndex(0);
        setVcfFileName(file.name);

        const c = contacts[0];
        setContactName(c.fullName || '');
        setContactTitle(c.title || '');
        setContactOrg(c.organization || '');
        setContactPhone(c.phone || '');
        setContactEmail(c.email || '');
        setContactUrl(c.url || '');
        setContactAddress(c.address || '');

        setVcfSuccessMsg(
          contacts.length > 1
            ? `Imported ${contacts.length} contacts from "${file.name}". Showing Contact 1.`
            : `Imported contact from "${file.name}". You can review and edit details below.`
        );
      } catch (err: any) {
        setErrorMsg(err.message || 'Failed to read contact file.');
        setParsedContacts([]);
        setVcfFileName(null);
        setVcfSuccessMsg(null);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Error reading the selected contact file.');
    };
    reader.readAsText(file, 'utf-8');

    e.target.value = '';
  };

  const handleSelectParsedContact = (idx: number) => {
    setSelectedContactIndex(idx);
    const c = parsedContacts[idx];
    if (c) {
      setContactName(c.fullName || '');
      setContactTitle(c.title || '');
      setContactOrg(c.organization || '');
      setContactPhone(c.phone || '');
      setContactEmail(c.email || '');
      setContactUrl(c.url || '');
      setContactAddress(c.address || '');
      setVcfSuccessMsg(`Loaded contact ${idx + 1} of ${parsedContacts.length}: ${c.fullName || 'Unnamed'}`);
    }
  };

  const handleGenerate = async () => {
    const payload = buildPayload();
    setErrorMsg(null);

    if (!payload) {
      setErrorMsg('Please enter valid content to generate a QR code.');
      setQrPngUrl(null);
      setQrSvgString(null);
      return;
    }

    try {
      setIsGenerating(true);

      const pngUrl = await QRCode.toDataURL(payload, {
        width: qrSize,
        margin: 2,
        errorCorrectionLevel: correctionLevel,
        color: {
          dark: fgColor,
          light: bgColor,
        },
      });

      const svg = await QRCode.toString(payload, {
        type: 'svg',
        width: qrSize,
        margin: 2,
        errorCorrectionLevel: correctionLevel,
        color: {
          dark: fgColor,
          light: bgColor,
        },
      });

      setQrPngUrl(pngUrl);
      setQrSvgString(svg);
    } catch (err: any) {
      console.error('QR generation error:', err);
      setErrorMsg(err.message || 'Failed to generate QR code.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!qrPngUrl) return;
    try {
      const res = await fetch(qrPngUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      const payload = buildPayload();
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadSvg = () => {
    if (!qrSvgString) return;
    const blob = new Blob([qrSvgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'qrcode.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setUrlInput('');
    setTextInput('');
    setWifiSsid('');
    setWifiPassword('');
    setContactName('');
    setContactTitle('');
    setContactOrg('');
    setContactPhone('');
    setContactEmail('');
    setContactUrl('');
    setContactAddress('');
    setVcfFileName(null);
    setParsedContacts([]);
    setSelectedContactIndex(0);
    setVcfSuccessMsg(null);
    setImageUrlInput('');
    setQrPngUrl(null);
    setQrSvgString(null);
    setErrorMsg(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <ToolBackButton onBack={onBack} />
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            QR Generator
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Create custom QR codes for web links, text messages, Wi-Fi networks, and contact cards.
          </p>
        </div>

        {qrPngUrl && (
          <button
            type="button"
            onClick={handleReset}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-700 hover:text-slate-900 transition-colors cursor-pointer shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Configuration Panel */}
        <div className="lg:col-span-7 space-y-5">
          {/* Content Type Selector */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <label className="text-xs font-semibold text-slate-700 block mb-2.5">
              Content Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => { setContentType('url'); setErrorMsg(null); }}
                className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                  contentType === 'url'
                    ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span>Web URL</span>
              </button>

              <button
                type="button"
                onClick={() => { setContentType('text'); setErrorMsg(null); }}
                className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                  contentType === 'text'
                    ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Plain Text</span>
              </button>

              <button
                type="button"
                onClick={() => { setContentType('wifi'); setErrorMsg(null); }}
                className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                  contentType === 'wifi'
                    ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Wifi className="w-4 h-4" />
                <span>Wi-Fi</span>
              </button>

              <button
                type="button"
                onClick={() => { setContentType('contact'); setErrorMsg(null); }}
                className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                  contentType === 'contact'
                    ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <User className="w-4 h-4" />
                <span>Contact</span>
              </button>

              <button
                type="button"
                onClick={() => { setContentType('image-url'); setErrorMsg(null); }}
                className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                  contentType === 'image-url'
                    ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <span>Image Link</span>
              </button>
            </div>
          </div>

          {/* Dynamic Inputs */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 shadow-sm">
            {contentType === 'url' && (
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1.5">
                  Website URL
                </label>
                <input
                  type="url"
                  placeholder="https://example.com"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                />
              </div>
            )}

            {contentType === 'text' && (
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1.5">
                  Text Message
                </label>
                <textarea
                  rows={4}
                  placeholder="Type any message, note, or code snippet..."
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg p-3 text-xs text-slate-900 placeholder-slate-400 resize-none"
                />
              </div>
            )}

            {contentType === 'wifi' && (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1.5">
                    Network Name (SSID)
                  </label>
                  <input
                    type="text"
                    placeholder="Home_WiFi"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1.5">
                      Password
                    </label>
                    <input
                      type="text"
                      placeholder="Network password"
                      value={wifiPassword}
                      onChange={(e) => setWifiPassword(e.target.value)}
                      disabled={wifiEncryption === 'nopass'}
                      className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400 disabled:opacity-40"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1.5">
                      Encryption
                    </label>
                    <select
                      value={wifiEncryption}
                      onChange={(e: any) => setWifiEncryption(e.target.value)}
                      className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900"
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">None (Open Network)</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 pt-1">
                  <input
                    type="checkbox"
                    checked={wifiHidden}
                    onChange={(e) => setWifiHidden(e.target.checked)}
                    className="rounded border-slate-300 text-[#FD1843] focus:ring-0 accent-[#FD1843]"
                  />
                  <span>Hidden Network (SSID is not broadcast)</span>
                </label>
              </div>
            )}

            {contentType === 'contact' && (
              <div className="space-y-4">
                {/* Contact Source Selection */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <span className="text-xs font-medium text-slate-700">Contact Method</span>
                  <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setContactMode('manual');
                        setErrorMsg(null);
                      }}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        contactMode === 'manual'
                          ? 'bg-[#FD1843] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Manual Entry
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setContactMode('vcf');
                        setErrorMsg(null);
                      }}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        contactMode === 'vcf'
                          ? 'bg-[#FD1843] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Upload .VCF File
                    </button>
                  </div>
                </div>

                {/* Option B: VCF Upload Section */}
                {contactMode === 'vcf' && (
                  <div className="space-y-3">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-[#FD1843] shrink-0">
                          <Upload className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-xs font-semibold text-slate-900 block">
                            {vcfFileName ? vcfFileName : 'Select a .vcf (vCard) contact file'}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            Supports vCard 2.1, 3.0, and 4.0 files processed 100% locally in your browser.
                          </span>
                        </div>
                      </div>

                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold cursor-pointer transition-colors shadow-sm shrink-0 self-start sm:self-auto">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{vcfFileName ? 'Replace File' : 'Browse File'}</span>
                        <input
                          type="file"
                          accept=".vcf,text/vcard,text/x-vcard"
                          className="hidden"
                          onChange={handleVcfUpload}
                        />
                      </label>
                    </div>

                    {/* Multiple contacts dropdown */}
                    {parsedContacts.length > 1 && (
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                        <label className="text-xs font-medium text-slate-700 flex items-center justify-between">
                          <span>Select Contact to Encode ({parsedContacts.length} contacts found)</span>
                          <span className="text-[11px] text-[#FD1843] font-mono font-medium">
                            #{selectedContactIndex + 1}
                          </span>
                        </label>
                        <select
                          value={selectedContactIndex}
                          onChange={(e) => handleSelectParsedContact(Number(e.target.value))}
                          className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900"
                        >
                          {parsedContacts.map((c, i) => (
                            <option key={i} value={i}>
                              {i + 1}. {c.fullName || c.phone || c.email || 'Unnamed Contact'} {c.organization ? `(${c.organization})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {vcfSuccessMsg && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                        <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                        <span>{vcfSuccessMsg}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Review & Edit Fields */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {contactMode === 'vcf' ? 'Review & Edit Extracted Contact' : 'Contact Details'}
                    </span>
                    <span className="text-[11px] text-slate-400">* Required field</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1.5">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        placeholder="Jane Doe"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1.5">
                        Job Title
                      </label>
                      <input
                        type="text"
                        placeholder="Product Designer"
                        value={contactTitle}
                        onChange={(e) => setContactTitle(e.target.value)}
                        className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1.5">
                        Company / Organization
                      </label>
                      <input
                        type="text"
                        placeholder="Acme Corp"
                        value={contactOrg}
                        onChange={(e) => setContactOrg(e.target.value)}
                        className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1.5">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        placeholder="+1 (555) 012-3456"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1.5">
                        Email Address
                      </label>
                      <input
                        type="email"
                        placeholder="jane@example.com"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1.5">
                        Website URL
                      </label>
                      <input
                        type="url"
                        placeholder="https://example.com"
                        value={contactUrl}
                        onChange={(e) => setContactUrl(e.target.value)}
                        className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1.5">
                      Address
                    </label>
                    <input
                      type="text"
                      placeholder="123 Main St, Springfield, IL 62701, USA"
                      value={contactAddress}
                      onChange={(e) => setContactAddress(e.target.value)}
                      className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                    />
                  </div>
                </div>
              </div>
            )}

            {contentType === 'image-url' && (
              <div className="space-y-2.5">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1.5">
                    Image Direct URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://example.com/photo.jpg"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-3 text-xs text-slate-900 placeholder-slate-400"
                  />
                </div>
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                  <Info className="w-4 h-4 text-[#FD1843] shrink-0 mt-0.5" />
                  <span>
                    Standard QR codes have a maximum capacity of ~3 KB and encode web links pointing to images. High-resolution bitmap image files cannot be directly embedded inside a raw QR matrix.
                  </span>
                </div>
              </div>
            )}

            {/* Error Message */}
            {errorMsg && (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Customization Options */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 shadow-sm">
            <h3 className="text-xs font-semibold text-slate-900">
              Appearance & Precision
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="text-slate-600 block mb-1.5">QR Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="w-8 h-8 rounded border border-slate-200 bg-transparent cursor-pointer"
                  />
                  <span className="font-mono text-slate-700 text-[11px] uppercase">{fgColor}</span>
                </div>
              </div>

              <div>
                <label className="text-slate-600 block mb-1.5">Background</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-8 h-8 rounded border border-slate-200 bg-transparent cursor-pointer"
                  />
                  <span className="font-mono text-slate-700 text-[11px] uppercase">{bgColor}</span>
                </div>
              </div>

              <div>
                <label className="text-slate-600 block mb-1.5">Resolution</label>
                <select
                  value={qrSize}
                  onChange={(e) => setQrSize(Number(e.target.value))}
                  className="w-full h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-2 text-xs text-slate-900"
                >
                  <option value={200}>200 × 200 px</option>
                  <option value={320}>320 × 320 px</option>
                  <option value={480}>480 × 480 px</option>
                  <option value={640}>640 × 640 px</option>
                </select>
              </div>

              <div>
                <label className="text-slate-600 block mb-1.5">Error Correction</label>
                <select
                  value={correctionLevel}
                  onChange={(e: any) => setCorrectionLevel(e.target.value)}
                  className="w-full h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-2 text-xs text-slate-900"
                >
                  <option value="L">Low (7%)</option>
                  <option value="M">Medium (15%)</option>
                  <option value="Q">Quartile (25%)</option>
                  <option value="H">High (30%)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Generate Button */}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full h-10 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>{isGenerating ? 'Generating...' : 'Generate QR Code'}</span>
          </button>
        </div>

        {/* QR Preview & Download Panel */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center bg-white border border-slate-200 rounded-xl p-6 min-h-[380px] shadow-sm">
          {qrPngUrl ? (
            <div className="w-full flex flex-col items-center space-y-5 animate-in fade-in duration-200">
              <div
                className="p-4 rounded-xl shadow-md border border-slate-200 max-w-[280px]"
                style={{ backgroundColor: bgColor }}
              >
                <img
                  src={qrPngUrl}
                  alt="Generated QR Code"
                  className="w-full h-auto aspect-square object-contain block rounded"
                />
              </div>

              <div className="w-full space-y-2 pt-2">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={qrPngUrl}
                    download="qrcode.png"
                    className="h-9 px-3 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PNG</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-slate-900 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download SVG</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700 font-medium">Copied to Clipboard</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Image to Clipboard</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-[#FD1843]">
                <QrCode className="w-6 h-6 text-[#FD1843]" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                Enter text or a URL to generate a QR code.
              </h3>
              <p className="text-xs text-slate-600 max-w-xs leading-relaxed">
                Choose a content type on the left and click Generate to create a high-resolution QR matrix.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
