import React, { useState } from 'react';
import {
  Upload,
  Download,
  Check,
  BookOpen,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Table,
  Bold,
  Italic,
  Code,
  List,
  Heading1,
  Heading2,
  FileText
} from 'lucide-react';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import DOMPurify from 'dompurify';
import { PDFDocument } from 'pdf-lib';
import {
  extractPdfContent,
  convertPdfToDocx,
  convertPdfToXlsx,
  convertPdfToCsv,
  convertPdfToPptx,
  convertPdfToTxt,
  convertPdfToHtml,
  convertDocxToPdf,
  convertSpreadsheetToPdf,
  convertTextToPdf
} from '../../utils/pdfConverter';
import { ToolBackButton } from '../common/ToolBackButton';

type ConverterTab = 'file-converter' | 'editor';

type SourceFormat = 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'md' | 'html' | 'txt' | 'csv' | 'image';
type TargetFormat = 'docx' | 'xlsx' | 'pptx' | 'pdf' | 'html' | 'md' | 'txt' | 'csv' | 'json';

interface FormatOption {
  id: TargetFormat;
  label: string;
  ext: string;
  mime: string;
}

const TARGET_FORMAT_MAP: Record<SourceFormat, FormatOption[]> = {
  pdf: [
    { id: 'docx', label: 'Word Document (.docx)', ext: '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    { id: 'xlsx', label: 'Excel Workbook (.xlsx)', ext: '.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    { id: 'pptx', label: 'PowerPoint Presentation (.pptx)', ext: '.pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
    { id: 'csv', label: 'Comma-Separated Values (.csv)', ext: '.csv', mime: 'text/csv' },
    { id: 'html', label: 'HTML Web Page (.html)', ext: '.html', mime: 'text/html' },
    { id: 'txt', label: 'Plain Text (.txt)', ext: '.txt', mime: 'text/plain' }
  ],
  docx: [
    { id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf', mime: 'application/pdf' },
    { id: 'html', label: 'HTML Web Page (.html)', ext: '.html', mime: 'text/html' },
    { id: 'md', label: 'Markdown (.md)', ext: '.md', mime: 'text/markdown' },
    { id: 'txt', label: 'Plain Text (.txt)', ext: '.txt', mime: 'text/plain' }
  ],
  xlsx: [
    { id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf', mime: 'application/pdf' },
    { id: 'csv', label: 'Comma-Separated Values (.csv)', ext: '.csv', mime: 'text/csv' },
    { id: 'json', label: 'JSON Data (.json)', ext: '.json', mime: 'application/json' },
    { id: 'html', label: 'HTML Table (.html)', ext: '.html', mime: 'text/html' }
  ],
  pptx: [
    { id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf', mime: 'application/pdf' },
    { id: 'txt', label: 'Plain Text (.txt)', ext: '.txt', mime: 'text/plain' },
    { id: 'html', label: 'HTML Slides (.html)', ext: '.html', mime: 'text/html' }
  ],
  md: [
    { id: 'html', label: 'HTML Web Page (.html)', ext: '.html', mime: 'text/html' },
    { id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf', mime: 'application/pdf' },
    { id: 'docx', label: 'Word Document (.docx)', ext: '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    { id: 'txt', label: 'Plain Text (.txt)', ext: '.txt', mime: 'text/plain' }
  ],
  html: [
    { id: 'md', label: 'Markdown (.md)', ext: '.md', mime: 'text/markdown' },
    { id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf', mime: 'application/pdf' },
    { id: 'docx', label: 'Word Document (.docx)', ext: '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    { id: 'txt', label: 'Plain Text (.txt)', ext: '.txt', mime: 'text/plain' }
  ],
  csv: [
    { id: 'xlsx', label: 'Excel Workbook (.xlsx)', ext: '.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    { id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf', mime: 'application/pdf' },
    { id: 'json', label: 'JSON Data (.json)', ext: '.json', mime: 'application/json' },
    { id: 'html', label: 'HTML Table (.html)', ext: '.html', mime: 'text/html' }
  ],
  txt: [
    { id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf', mime: 'application/pdf' },
    { id: 'docx', label: 'Word Document (.docx)', ext: '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    { id: 'html', label: 'HTML Web Page (.html)', ext: '.html', mime: 'text/html' }
  ],
  image: [
    { id: 'pdf', label: 'PDF Document (.pdf)', ext: '.pdf', mime: 'application/pdf' }
  ]
};

export interface DocumentConverterProps {
  onBack?: () => void;
}

export const DocumentConverter: React.FC<DocumentConverterProps> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<ConverterTab>('file-converter');

  // --- FILE CONVERTER STATE ---
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sourceFormat, setSourceFormat] = useState<SourceFormat | null>(null);
  const [targetFormat, setTargetFormat] = useState<TargetFormat>('docx');
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [conversionError, setConversionError] = useState<string | null>(null);
  const [convertedResult, setConvertedResult] = useState<{
    blob: Blob;
    filename: string;
    previewText?: string;
    previewHtml?: string;
    previewTable?: string[][];
  } | null>(null);

  // --- DOCUMENT / MARKDOWN EDITOR STATE ---
  const [inputText, setInputText] = useState<string>('');
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // Detect file extension and assign source format
  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setConversionError(null);
    setConvertedResult(null);

    const name = file.name.toLowerCase();
    let fmt: SourceFormat = 'pdf';

    if (name.endsWith('.pdf')) fmt = 'pdf';
    else if (name.endsWith('.docx')) fmt = 'docx';
    else if (name.endsWith('.doc')) {
      // Legacy binary DOC
      setConversionError('Legacy binary .doc format requires conversion to modern .docx. Please re-save as .docx or use a plain text format.');
      fmt = 'docx';
    }
    else if (name.endsWith('.xlsx')) fmt = 'xlsx';
    else if (name.endsWith('.xls')) {
      // Legacy XLS can be read by SheetJS
      fmt = 'xlsx';
    }
    else if (name.endsWith('.pptx') || name.endsWith('.ppt')) fmt = 'pptx';
    else if (name.endsWith('.md')) fmt = 'md';
    else if (name.endsWith('.html') || name.endsWith('.htm')) fmt = 'html';
    else if (name.endsWith('.csv')) fmt = 'csv';
    else if (name.endsWith('.txt')) fmt = 'txt';
    else if (name.match(/\.(png|jpe?g|webp|bmp)$/)) fmt = 'image';

    setSourceFormat(fmt);

    // Default target format for this source
    const options = TARGET_FORMAT_MAP[fmt] || [];
    if (options.length > 0) {
      setTargetFormat(options[0].id);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Convert Image to PDF
  const convertImageToPdf = async (file: File): Promise<Blob> => {
    const pdfDoc = await PDFDocument.create();
    const arrayBuffer = await file.arrayBuffer();
    let embeddedImg;

    if (file.type === 'image/jpeg' || file.name.toLowerCase().endsWith('.jpg') || file.name.toLowerCase().endsWith('.jpeg')) {
      embeddedImg = await pdfDoc.embedJpg(arrayBuffer);
    } else {
      // PNG fallback
      embeddedImg = await pdfDoc.embedPng(arrayBuffer);
    }

    const { width, height } = embeddedImg.scale(1);
    const page = pdfDoc.addPage([width, height]);
    page.drawImage(embeddedImg, {
      x: 0,
      y: 0,
      width,
      height,
    });

    const pdfBytes = await pdfDoc.save();
    return new Blob([pdfBytes as any], { type: 'application/pdf' });
  };

  // Execute conversion
  const executeConversion = async () => {
    if (!selectedFile || !sourceFormat) return;
    setIsConverting(true);
    setConversionError(null);
    setConvertedResult(null);

    try {
      const baseName = selectedFile.name.replace(/\.[^/.]+$/, '');

      // 1. IMAGE TO PDF
      if (sourceFormat === 'image') {
        const outBlob = await convertImageToPdf(selectedFile);
        setConvertedResult({
          blob: outBlob,
          filename: `${baseName}.pdf`,
          previewText: `Image converted to single-page PDF document (${selectedFile.name}).`,
        });
        setIsConverting(false);
        return;
      }

      // 2. PDF SOURCE CONVERSIONS
      if (sourceFormat === 'pdf') {
        const extraction = await extractPdfContent(selectedFile);

        if (extraction.isScanned) {
          setConversionError(
            'Scanned PDF detected. This document contains raster images without extractable text. OCR is required to convert scanned PDFs, which is not available in offline client-side mode.'
          );
          setIsConverting(false);
          return;
        }

        let outBlob: Blob;
        let outName = `${baseName}.${targetFormat}`;
        let previewText = extraction.fullText.substring(0, 800);
        let previewTable: string[][] | undefined = extraction.allTables[0];

        switch (targetFormat) {
          case 'docx':
            outBlob = await convertPdfToDocx(extraction);
            break;
          case 'xlsx':
            outBlob = await convertPdfToXlsx(extraction);
            break;
          case 'csv':
            outBlob = await convertPdfToCsv(extraction);
            break;
          case 'pptx':
            outBlob = await convertPdfToPptx(extraction);
            break;
          case 'txt':
            outBlob = await convertPdfToTxt(extraction);
            break;
          case 'html':
            outBlob = await convertPdfToHtml(extraction);
            break;
          default:
            throw new Error(`Unsupported target format: ${targetFormat}`);
        }

        setConvertedResult({
          blob: outBlob,
          filename: outName,
          previewText,
          previewTable,
        });
      }

      // 3. DOCX SOURCE CONVERSIONS
      else if (sourceFormat === 'docx') {
        const arrayBuffer = await selectedFile.arrayBuffer();

        if (targetFormat === 'pdf') {
          const outBlob = await convertDocxToPdf(selectedFile);
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.pdf`,
            previewText: 'DOCX document converted to PDF.',
          });
        } else if (targetFormat === 'html') {
          const result = await mammoth.convertToHtml({ arrayBuffer });
          const outBlob = new Blob([result.value], { type: 'text/html' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.html`,
            previewHtml: result.value,
          });
        } else if (targetFormat === 'txt') {
          const result = await mammoth.extractRawText({ arrayBuffer });
          const outBlob = new Blob([result.value], { type: 'text/plain' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.txt`,
            previewText: result.value.substring(0, 800),
          });
        } else if (targetFormat === 'md') {
          const result = await mammoth.extractRawText({ arrayBuffer });
          const outBlob = new Blob([result.value], { type: 'text/markdown' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.md`,
            previewText: result.value.substring(0, 800),
          });
        }
      }

      // 4. XLSX / XLS SOURCE CONVERSIONS
      else if (sourceFormat === 'xlsx') {
        const arrayBuffer = await selectedFile.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[firstSheetName];

        if (targetFormat === 'pdf') {
          const outBlob = await convertSpreadsheetToPdf(selectedFile);
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.pdf`,
            previewText: `Workbook sheet "${firstSheetName}" converted to PDF table.`,
          });
        } else if (targetFormat === 'csv') {
          const csvText = XLSX.utils.sheet_to_csv(sheet);
          const outBlob = new Blob([csvText], { type: 'text/csv' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.csv`,
            previewText: csvText.substring(0, 800),
          });
        } else if (targetFormat === 'json') {
          const jsonData = XLSX.utils.sheet_to_json(sheet);
          const jsonText = JSON.stringify(jsonData, null, 2);
          const outBlob = new Blob([jsonText], { type: 'application/json' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.json`,
            previewText: jsonText.substring(0, 800),
          });
        } else if (targetFormat === 'html') {
          const htmlText = XLSX.utils.sheet_to_html(sheet);
          const outBlob = new Blob([htmlText], { type: 'text/html' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.html`,
            previewHtml: htmlText,
          });
        }
      }

      // 5. CSV SOURCE CONVERSIONS
      else if (sourceFormat === 'csv') {
        const text = await selectedFile.text();
        const workbook = XLSX.read(text, { type: 'string' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];

        if (targetFormat === 'xlsx') {
          const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
          const outBlob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.xlsx`,
            previewText: `CSV converted to Excel workbook (${selectedFile.name}).`,
          });
        } else if (targetFormat === 'pdf') {
          const outBlob = await convertSpreadsheetToPdf(selectedFile);
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.pdf`,
            previewText: 'CSV data converted to PDF table.',
          });
        } else if (targetFormat === 'json') {
          const jsonData = XLSX.utils.sheet_to_json(sheet);
          const jsonText = JSON.stringify(jsonData, null, 2);
          const outBlob = new Blob([jsonText], { type: 'application/json' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.json`,
            previewText: jsonText.substring(0, 800),
          });
        } else if (targetFormat === 'html') {
          const htmlText = XLSX.utils.sheet_to_html(sheet);
          const outBlob = new Blob([htmlText], { type: 'text/html' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.html`,
            previewHtml: htmlText,
          });
        }
      }

      // 6. TEXT / MARKDOWN / HTML CONVERSIONS
      else if (sourceFormat === 'md' || sourceFormat === 'txt' || sourceFormat === 'html') {
        const text = await selectedFile.text();

        if (targetFormat === 'pdf') {
          const outBlob = await convertTextToPdf(text, selectedFile.name);
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.pdf`,
            previewText: text.substring(0, 800),
          });
        } else if (targetFormat === 'html') {
          const html = sourceFormat === 'md' ? renderMarkdown(text) : `<pre>${text}</pre>`;
          const outBlob = new Blob([html], { type: 'text/html' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.html`,
            previewHtml: html,
          });
        } else if (targetFormat === 'txt') {
          const outBlob = new Blob([text], { type: 'text/plain' });
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.txt`,
            previewText: text.substring(0, 800),
          });
        } else if (targetFormat === 'docx') {
          const extraction = {
            isScanned: false,
            totalPages: 1,
            totalTextLength: text.length,
            fullText: text,
            allTables: [],
            pages: [{
              pageNumber: 1,
              width: 595,
              height: 842,
              textItems: [],
              lines: text.split('\n'),
              tables: [],
              rawText: text,
            }],
          };
          const outBlob = await convertPdfToDocx(extraction);
          setConvertedResult({
            blob: outBlob,
            filename: `${baseName}.docx`,
            previewText: text.substring(0, 800),
          });
        }
      }
    } catch (err: any) {
      console.error('Conversion failed:', err);
      setConversionError(err.message || 'Conversion failed. Please verify the source file format.');
    } finally {
      setIsConverting(false);
    }
  };

  const handleDownload = () => {
    if (!convertedResult) return;
    const url = URL.createObjectURL(convertedResult.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = convertedResult.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Markdown parsing with DOMPurify sanitization
  const renderMarkdown = (md: string): string => {
    let html = md
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Code blocks
    html = html.replace(/```([\s\S]*?)```/g, '<pre class="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-xs overflow-x-auto text-slate-800 my-3"><code>$1</code></pre>');
    // Inline code
    html = html.replace(/`([^`]+)`/g, '<code class="bg-rose-50 px-1.5 py-0.5 rounded text-[#FD1843] font-mono text-[11px] border border-rose-100">$1</code>');
    // Headers
    html = html.replace(/^### (.*$)/gim, '<h3 class="text-sm font-semibold text-slate-900 mt-4 mb-2">$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2 class="text-base font-semibold text-slate-900 mt-5 mb-2.5 pb-1 border-b border-slate-200">$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1 class="text-lg font-bold text-slate-900 mt-6 mb-3 pb-1.5 border-b border-slate-200">$1</h1>');
    // Bold & Italic
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-slate-900">$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em class="italic text-slate-700">$1</em>');
    // Bullet lists
    html = html.replace(/^\s*-\s+(.*$)/gim, '<li class="ml-4 list-disc text-slate-700 my-1">$1</li>');
    // Paragraphs
    html = html.replace(/\n\n/g, '</p><p class="my-2.5 text-xs text-slate-700 leading-relaxed">');

    const clean = DOMPurify.sanitize(html, {
      ALLOWED_TAGS: ['h1', 'h2', 'h3', 'p', 'strong', 'em', 'code', 'pre', 'li', 'ul', 'ol', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'blockquote', 'hr', 'a'],
      ALLOWED_ATTR: ['href', 'class']
    });

    return clean;
  };

  const insertEditorTemplate = (snippet: string) => {
    setInputText(prev => prev ? `${prev}\n${snippet}` : snippet);
  };

  const handleExportEditorPdf = async () => {
    if (!inputText.trim()) return;
    try {
      setIsExportingPdf(true);
      const outBlob = await convertTextToPdf(inputText, 'document.pdf');
      const url = URL.createObjectURL(outBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'document.pdf';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('PDF export error:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleResetConverter = () => {
    setSelectedFile(null);
    setSourceFormat(null);
    setConvertedResult(null);
    setConversionError(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <ToolBackButton onBack={onBack} />
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Document Converter & Editor
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Convert between PDF, Word, Excel, CSV, HTML, and Markdown, or draft documents in the editor.
          </p>
        </div>

        {/* Mode Selector Tabs */}
        <div className="inline-flex p-1 bg-white border border-slate-200 rounded-lg text-xs self-start sm:self-auto shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab('file-converter')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              activeTab === 'file-converter' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Format Converter</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              activeTab === 'editor' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Document Editor</span>
          </button>
        </div>
      </div>

      {/* TAB 1: FORMAT CONVERTER */}
      {activeTab === 'file-converter' && (
        <div className="space-y-6">
          {!selectedFile ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="flex flex-col items-center justify-center p-14 text-center bg-white border border-dashed border-rose-200 rounded-2xl space-y-3 shadow-sm"
            >
              <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-[#FD1843]">
                <Upload className="w-6 h-6 text-[#FD1843]" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                Choose a document to convert or edit.
              </h3>
              <p className="text-xs text-slate-600 max-w-md leading-relaxed">
                Drag and drop your file here, or browse from your computer. Supports PDF, DOCX, XLSX, CSV, PPTX, HTML, Markdown, and Images.
              </p>
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors mt-2">
                <Upload className="w-3.5 h-3.5" />
                <span>Select Document File</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.md,.html,.htm,.txt,.csv,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) => e.target.files && e.target.files[0] && handleFileSelect(e.target.files[0])}
                />
              </label>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-sm">
              {/* Selected File Details */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-[#FD1843]">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{selectedFile.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Detected Format: <span className="uppercase font-semibold text-slate-800">{sourceFormat}</span> ({Math.round(selectedFile.size / 1024)} KB)
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetConverter}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-700 hover:text-slate-900 transition-colors cursor-pointer self-start sm:self-auto shadow-sm"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Choose Another File</span>
                </button>
              </div>

              {/* Conversion Config */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1.5">
                    Source File Format
                  </label>
                  <div className="h-9 px-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center text-xs text-slate-700 uppercase font-mono font-medium">
                    {sourceFormat} (Client detected)
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1.5">
                    Target Output Format
                  </label>
                  <select
                    value={targetFormat}
                    onChange={(e: any) => setTargetFormat(e.target.value)}
                    className="w-full h-9 px-3 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg text-xs text-slate-900"
                  >
                    {sourceFormat && (TARGET_FORMAT_MAP[sourceFormat] || []).map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Error Message & OCR Warning */}
              {conversionError && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{conversionError}</span>
                </div>
              )}

              {/* Action Button */}
              <button
                type="button"
                onClick={executeConversion}
                disabled={isConverting}
                className="w-full h-10 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>{isConverting ? 'Processing Conversion...' : `Convert ${sourceFormat?.toUpperCase()} to ${targetFormat.toUpperCase()}`}</span>
              </button>

              {/* Result & Download Section */}
              {convertedResult && (
                <div className="pt-6 border-t border-slate-100 space-y-4 animate-in fade-in duration-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <div className="flex items-center gap-2 text-xs text-emerald-800">
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>Converted successfully: <strong className="text-emerald-950 font-semibold">{convertedResult.filename}</strong></span>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Converted File</span>
                    </button>
                  </div>

                  {/* Preview of Output */}
                  {convertedResult.previewText && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-medium text-slate-700">Extracted Content Preview</span>
                      <pre className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800 max-h-48 overflow-y-auto whitespace-pre-wrap">
                        {convertedResult.previewText}
                      </pre>
                    </div>
                  )}

                  {convertedResult.previewTable && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                        <Table className="w-3.5 h-3.5 text-[#FD1843]" />
                        <span>Extracted Table Structure</span>
                      </span>
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-xs text-slate-800">
                          <tbody>
                            {convertedResult.previewTable.slice(0, 8).map((row, rIdx) => (
                              <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-100 font-semibold text-slate-900' : 'border-t border-slate-200'}>
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="p-2 border-r border-slate-200 last:border-0">{cell}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DOCUMENT & MARKDOWN EDITOR */}
      {activeTab === 'editor' && (
        <div className="space-y-4">
          {/* Editor Formatting Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 p-2 bg-white border border-slate-200 rounded-xl text-xs shadow-sm">
            <button
              type="button"
              onClick={() => insertEditorTemplate('# Headline 1')}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Heading 1"
            >
              <Heading1 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertEditorTemplate('## Section Heading')}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Heading 2"
            >
              <Heading2 className="w-3.5 h-3.5" />
            </button>

            <div className="w-[1px] h-4 bg-slate-200 mx-1" />

            <button
              type="button"
              onClick={() => insertEditorTemplate('**Bold Text**')}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Bold"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertEditorTemplate('*Italic Text*')}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Italic"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertEditorTemplate('`inline code`')}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Code snippet"
            >
              <Code className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertEditorTemplate('- Bullet item\n- Second item')}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Bullet List"
            >
              <List className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => insertEditorTemplate('| Column 1 | Column 2 |\n| :--- | :--- |\n| Item A | Data 1 |\n| Item B | Data 2 |')}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Insert Table"
            >
              <Table className="w-3.5 h-3.5" />
            </button>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportEditorPdf}
                disabled={isExportingPdf || !inputText.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export to PDF</span>
              </button>
            </div>
          </div>

          {/* Dual-Pane Editor & Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Editor Input */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col space-y-2 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
                <span className="font-semibold text-slate-800">Editor Input (Markdown / Plain Text)</span>
                <span className="font-mono text-[11px]">{inputText.length} characters</span>
              </div>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type or paste Markdown or plain text here..."
                rows={18}
                className="w-full flex-1 bg-slate-50/50 border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg p-3 text-xs font-mono text-slate-900 resize-none leading-relaxed placeholder-slate-400"
              />
            </div>

            {/* Sanitized Live Preview */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col space-y-2 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
                <span className="font-semibold text-slate-800">Live Formatted Preview</span>
                <span className="text-[11px] text-emerald-600 font-mono font-medium">Sanitized (DOMPurify)</span>
              </div>
              <div className="w-full flex-1 bg-slate-50/50 border border-slate-200 rounded-lg p-4 text-xs overflow-y-auto max-h-[460px]">
                {inputText.trim() ? (
                  <div
                    dangerouslySetInnerHTML={{ __html: renderMarkdown(inputText) }}
                    className="prose max-w-none text-xs leading-relaxed text-slate-800"
                  />
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 p-8 space-y-2">
                    <FileText className="w-8 h-8 text-slate-300" />
                    <span>Formatted document preview will appear here as you type.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
