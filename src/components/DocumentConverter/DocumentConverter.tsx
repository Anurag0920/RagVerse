import React, { useState, useRef, useEffect } from 'react';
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
  FileText,
  Images,
  Trash2,
  X,
  Plus,
  Loader2
} from 'lucide-react';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import DOMPurify from 'dompurify';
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
import {
  type ImageQueueItem,
  type ImagePdfPageSummary,
  validateImageFile,
  generateCombinedPdfFromImages,
  getFileSignature,
  formatFileSize
} from '../../utils/imageToPdf';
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
    fileSize?: number;
    pageCount?: number;
    pagesSummary?: ImagePdfPageSummary[];
    previewText?: string;
    previewHtml?: string;
    previewTable?: string[][];
  } | null>(null);

  // --- MULTI-IMAGE TO PDF STATE ---
  const [imageItems, setImageItems] = useState<ImageQueueItem[]>([]);
  const imageItemsRef = useRef<ImageQueueItem[]>([]);
  const [isValidatingImages, setIsValidatingImages] = useState<boolean>(false);
  const [imageProgress, setImageProgress] = useState<{ current: number; total: number } | null>(null);
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);
  const isConvertingRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const imageIdCounterRef = useRef<number>(0);

  useEffect(() => {
    imageItemsRef.current = imageItems;
  }, [imageItems]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      imageItemsRef.current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  // --- DOCUMENT / MARKDOWN EDITOR STATE ---
  const [inputText, setInputText] = useState<string>('');
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  const isKnownNonImageDoc = (file: File): boolean => {
    const lower = file.name.toLowerCase();
    return !file.type.startsWith('image/') && /\.(pdf|docx?|xlsx?|pptx?|md|html?|csv|txt)$/.test(lower);
  };

  // Detect single non-image document extension and assign source format
  const handleSingleDocumentSelect = (file: File) => {
    setSelectedFile(file);
    setConversionError(null);
    setConvertedResult(null);
    setDuplicateNotice(null);

    const name = file.name.toLowerCase();
    let fmt: SourceFormat = 'pdf';

    if (name.endsWith('.pdf')) fmt = 'pdf';
    else if (name.endsWith('.docx')) fmt = 'docx';
    else if (name.endsWith('.doc')) {
      setConversionError('Legacy binary .doc format requires conversion to modern .docx. Please re-save as .docx or use a plain text format.');
      fmt = 'docx';
    }
    else if (name.endsWith('.xlsx')) fmt = 'xlsx';
    else if (name.endsWith('.xls')) {
      fmt = 'xlsx';
    }
    else if (name.endsWith('.pptx') || name.endsWith('.ppt')) fmt = 'pptx';
    else if (name.endsWith('.md')) fmt = 'md';
    else if (name.endsWith('.html') || name.endsWith('.htm')) fmt = 'html';
    else if (name.endsWith('.csv')) fmt = 'csv';
    else if (name.endsWith('.txt')) fmt = 'txt';

    setSourceFormat(fmt);

    const options = TARGET_FORMAT_MAP[fmt] || [];
    if (options.length > 0) {
      setTargetFormat(options[0].id);
    }
  };

  // Handle single document OR 1+ images (including multi-select / drag & drop)
  const handleFilesSelect = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    // Preserve single-document conversion workflow for non-image documents when not in image queue
    if (imageItemsRef.current.length === 0 && incoming.length === 1 && isKnownNonImageDoc(incoming[0])) {
      handleSingleDocumentSelect(incoming[0]);
      return;
    }

    // Reject multi-file non-image selections with helpful guidance
    if (imageItemsRef.current.length === 0 && incoming.length > 1 && incoming.every(isKnownNonImageDoc)) {
      setConversionError(
        'Multi-file selection is supported for combining images (PNG, JPEG, WebP) into one PDF. Please select a single file for PDF, Word, Excel, or text document conversions.'
      );
      return;
    }

    // Enter / append to Images to PDF workflow
    setSelectedFile(null);
    setSourceFormat(null);
    setConvertedResult(null);
    setConversionError(null);
    setDuplicateNotice(null);

    const existingSignatures = new Set(imageItemsRef.current.map((item) => item.signature));
    const batchSignatures = new Set<string>();
    const uniqueFiles: File[] = [];
    const skippedDuplicates: string[] = [];

    for (const file of incoming) {
      const sig = getFileSignature(file);
      if (existingSignatures.has(sig) || batchSignatures.has(sig)) {
        skippedDuplicates.push(file.name);
        continue;
      }
      batchSignatures.add(sig);
      uniqueFiles.push(file);
    }

    if (skippedDuplicates.length > 0) {
      setDuplicateNotice(`Skipped duplicate file(s) already in your selection: ${skippedDuplicates.join(', ')}`);
    }

    if (uniqueFiles.length === 0) return;

    setIsValidatingImages(true);
    try {
      const validatedBatch: ImageQueueItem[] = [];
      for (const file of uniqueFiles) {
        const nextId = `img-${++imageIdCounterRef.current}`;
        const validated = await validateImageFile(file, nextId);
        if (!isMountedRef.current) {
          if (validated.previewUrl) URL.revokeObjectURL(validated.previewUrl);
          validatedBatch.forEach((item) => {
            if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
          });
          return;
        }
        validatedBatch.push(validated);
      }

      setImageItems((prev) => {
        const currentSigs = new Set(prev.map((item) => item.signature));
        const dedupedToAdd: ImageQueueItem[] = [];
        for (const item of validatedBatch) {
          if (currentSigs.has(item.signature)) {
            if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
          } else {
            currentSigs.add(item.signature);
            dedupedToAdd.push(item);
          }
        }
        return [...prev, ...dedupedToAdd];
      });
    } finally {
      if (isMountedRef.current) {
        setIsValidatingImages(false);
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleFilesSelect(e.dataTransfer.files);
    }
  };

  const handleRemoveImage = (id: string) => {
    setImageItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const next = prev.filter((item) => item.id !== id);
      imageItemsRef.current = next;
      if (next.length === 0) {
        setConversionError(null);
        setDuplicateNotice(null);
      }
      return next;
    });
    setConvertedResult(null);
  };

  const handleRemoveInvalidImages = () => {
    setImageItems((prev) => {
      prev.forEach((item) => {
        if (!item.valid && item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
      const next = prev.filter((item) => item.valid);
      imageItemsRef.current = next;
      return next;
    });
    setConversionError(null);
    setConvertedResult(null);
  };

  const handleClearAllImages = () => {
    imageItemsRef.current.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    imageItemsRef.current = [];
    setImageItems([]);
    setConvertedResult(null);
    setConversionError(null);
    setDuplicateNotice(null);
    setImageProgress(null);
  };

  const executeImagesToPdfConversion = async () => {
    if (isConvertingRef.current || isValidatingImages) return;

    const currentItems = imageItemsRef.current;
    const invalidItems = currentItems.filter((item) => !item.valid);
    if (invalidItems.length > 0) {
      setConversionError(
        `Please remove or replace invalid file(s) before converting: ${invalidItems.map((i) => i.name).join(', ')}.`
      );
      return;
    }

    const validItems = currentItems.filter((item) => item.valid);
    if (validItems.length === 0) {
      setConversionError('Please select at least one valid PNG, JPEG, or WebP image.');
      return;
    }

    isConvertingRef.current = true;
    setIsConverting(true);
    setConversionError(null);
    setConvertedResult(null);
    setImageProgress({ current: 0, total: validItems.length });

    try {
      const result = await generateCombinedPdfFromImages(validItems, (current, total) => {
        if (isMountedRef.current) {
          setImageProgress({ current, total });
        }
      });

      if (!isMountedRef.current) return;

      const outputFilename =
        validItems.length === 1
          ? `${validItems[0].name.replace(/\.[^/.]+$/, '') || 'image'}.pdf`
          : 'ragverse-images-combined.pdf';

      setConvertedResult({
        blob: result.blob,
        filename: outputFilename,
        fileSize: result.blob.size,
        pageCount: result.pageCount,
        pagesSummary: result.pagesSummary
      });
    } catch (err: any) {
      console.error('Images to PDF conversion failed:', err);
      if (isMountedRef.current) {
        setConversionError(
          err?.message || 'Failed to generate combined PDF. Please check your selected images and try again.'
        );
      }
    } finally {
      isConvertingRef.current = false;
      if (isMountedRef.current) {
        setIsConverting(false);
        setImageProgress(null);
      }
    }
  };

  // Execute conversion for single non-image document
  const executeConversion = async () => {
    if (!selectedFile || !sourceFormat || isConvertingRef.current) return;
    isConvertingRef.current = true;
    setIsConverting(true);
    setConversionError(null);
    setConvertedResult(null);

    try {
      const baseName = selectedFile.name.replace(/\.[^/.]+$/, '');

      // 1. PDF SOURCE CONVERSIONS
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
      isConvertingRef.current = false;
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
    handleClearAllImages();
    setSelectedFile(null);
    setSourceFormat(null);
    setConvertedResult(null);
    setConversionError(null);
  };

  const validImageItems = imageItems.filter((item) => item.valid);
  const invalidImageItems = imageItems.filter((item) => !item.valid);
  const totalValidImageSize = validImageItems.reduce((sum, item) => sum + item.size, 0);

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
            Convert between PDF, Word, Excel, CSV, HTML, Markdown, and combine multiple images into one PDF.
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
          {imageItems.length > 0 ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
            >
              {/* Multi-Image Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-[#FD1843] shrink-0">
                    <Images className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Images to PDF ({imageItems.length} {imageItems.length === 1 ? 'image' : 'images'})
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {validImageItems.length} valid ({formatFileSize(totalValidImageSize)}) • Combined into 1 PDF (1 image per page, order preserved)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors cursor-pointer shadow-sm">
                    <Plus className="w-3.5 h-3.5 text-[#FD1843]" />
                    <span>Add More Images</span>
                    <input
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={isConverting || isValidatingImages}
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          void handleFilesSelect(e.target.files);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleClearAllImages}
                    disabled={isConverting}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-medium text-slate-700 transition-colors cursor-pointer shadow-sm disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>
                </div>
              </div>

              {/* Existing Source / Target Format Context */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1.5">
                    Source File Format
                  </label>
                  <div className="h-9 px-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center text-xs text-slate-700 uppercase font-mono font-medium">
                    IMAGE (Client detected)
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1.5">
                    Target Output Format
                  </label>
                  <select
                    value="pdf"
                    disabled
                    aria-label="Target Output Format"
                    className="w-full h-9 px-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-900"
                  >
                    {TARGET_FORMAT_MAP.image.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Duplicate Skipped Notice */}
              {duplicateNotice && (
                <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>{duplicateNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDuplicateNotice(null)}
                    aria-label="Dismiss duplicate notice"
                    className="p-0.5 rounded hover:bg-amber-100 text-amber-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Validation Error Summary for Invalid Images */}
              {invalidImageItems.length > 0 && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-rose-800">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                      <span>
                        {invalidImageItems.length} invalid {invalidImageItems.length === 1 ? 'file' : 'files'} found — remove or replace before converting:
                      </span>
                    </div>
                    {validImageItems.length > 0 && (
                      <button
                        type="button"
                        onClick={handleRemoveInvalidImages}
                        disabled={isConverting}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 font-medium cursor-pointer self-start sm:self-auto"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove Invalid Files</span>
                      </button>
                    )}
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-rose-700">
                    {invalidImageItems.map((item) => (
                      <li key={item.id}>{item.error || `${item.name}: Unsupported or corrupted image.`}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Conversion Runtime Error */}
              {conversionError && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{conversionError}</span>
                </div>
              )}

              {/* Image List & Thumbnails */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
                {imageItems.map((item, idx) => (
                  <div
                    key={item.id}
                    data-testid="selected-image-card"
                    className={`flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
                      item.valid
                        ? 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                        : 'bg-rose-50/70 border-rose-300'
                    }`}
                  >
                    {/* Thumbnail or Error Icon */}
                    <div className="relative w-14 h-14 rounded-lg border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center">
                      {item.valid && item.previewUrl ? (
                        <img
                          src={item.previewUrl}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-contain bg-slate-100"
                        />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-rose-500" />
                      )}
                      <span className="absolute top-0.5 left-0.5 px-1 py-0.2 rounded bg-slate-900/75 text-white font-mono text-[10px] leading-tight">
                        #{idx + 1}
                      </span>
                    </div>

                    {/* Metadata */}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate" title={item.name}>
                        {item.name}
                      </p>
                      {item.valid ? (
                        <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                          {item.width} × {item.height} • {formatFileSize(item.size)} • {item.format?.toUpperCase()}
                        </p>
                      ) : (
                        <p className="text-[11px] text-rose-600 mt-0.5 line-clamp-2" title={item.error}>
                          {item.error || 'Unsupported or corrupted file'}
                        </p>
                      )}
                    </div>

                    {/* Remove Button */}
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(item.id)}
                      disabled={isConverting}
                      aria-label={`Remove ${item.name}`}
                      title={`Remove ${item.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Validation Loading Indicator */}
              {isValidatingImages && (
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin text-[#FD1843]" />
                  <span>Validating selected images...</span>
                </div>
              )}

              {/* Convert Action Button */}
              <button
                type="button"
                onClick={() => void executeImagesToPdfConversion()}
                disabled={
                  isConverting ||
                  isValidatingImages ||
                  validImageItems.length === 0 ||
                  invalidImageItems.length > 0
                }
                className="w-full h-10 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                {isConverting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {imageProgress
                        ? `Converting image ${imageProgress.current} of ${imageProgress.total} to PDF...`
                        : 'Generating PDF...'}
                    </span>
                  </>
                ) : (
                  <>
                    <ArrowRight className="w-4 h-4" />
                    <span>
                      {validImageItems.length === 1
                        ? 'Convert to PDF (1 Page)'
                        : `Convert to PDF (${validImageItems.length} Images → 1 PDF)`}
                    </span>
                  </>
                )}
              </button>

              {/* Result & Download Section */}
              {convertedResult && (
                <div className="pt-5 border-t border-slate-100 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <div className="flex items-center gap-2 text-xs text-emerald-800">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        PDF ready: <strong className="text-emerald-950 font-semibold">{convertedResult.filename}</strong>{' '}
                        ({convertedResult.pageCount} {convertedResult.pageCount === 1 ? 'page' : 'pages'}
                        {convertedResult.fileSize ? ` • ${formatFileSize(convertedResult.fileSize)}` : ''})
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>
                  </div>

                  {convertedResult.pagesSummary && convertedResult.pagesSummary.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-medium text-slate-700">Combined PDF Page Layout</span>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg divide-y divide-slate-200/70 max-h-44 overflow-y-auto text-xs">
                        {convertedResult.pagesSummary.map((p) => (
                          <div key={p.pageNumber} className="px-3 py-2 flex items-center justify-between gap-3">
                            <span className="text-slate-800 font-medium truncate">
                              Page {p.pageNumber}: {p.fileName}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500 shrink-0">
                              {p.imageWidth}×{p.imageHeight}px → {p.pageWidth}×{p.pageHeight}pt ({p.pageWidth > p.pageHeight ? 'Landscape' : 'Portrait'})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : !selectedFile ? (
            <div className="space-y-4">
              {conversionError && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{conversionError}</span>
                </div>
              )}

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                className="flex flex-col items-center justify-center p-14 text-center bg-white border border-dashed border-rose-200 rounded-2xl space-y-3 shadow-sm"
              >
                <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-[#FD1843]">
                  <Upload className="w-6 h-6 text-[#FD1843]" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Choose a document or multiple images to convert.
                </h3>
                <p className="text-xs text-slate-600 max-w-md leading-relaxed">
                  Drag and drop files here, or browse from your computer. Supports PDF, DOCX, XLSX, CSV, PPTX, HTML, Markdown, or multiple images (PNG, JPEG, WebP) into one PDF.
                </p>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors mt-2">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Select Document or Images</span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.md,.html,.htm,.txt,.csv,.jpg,.jpeg,.png,.webp"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        void handleFilesSelect(e.target.files);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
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
