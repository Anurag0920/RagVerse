import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Upload,
  Files,
  Scissors,
  RotateCw,
  Stamp,
  PenTool,
  Download,
  Trash2,
  ArrowUp,
  ArrowDown,
  Check,
  AlertCircle,
  FileText,
  RefreshCw,
  Plus,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Square
} from 'lucide-react';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import { ToolBackButton } from '../common/ToolBackButton';
import { extractPdfContent } from '../../utils/pdfConverter';
import type { ExtractedPage, ExtractedTextItem } from '../../utils/pdfConverter';

export type PdfEditorTab = 'pages' | 'signature' | 'annotate' | 'merge' | 'split';

export interface PageItem {
  id: string;
  pageIndex: number; // 0-based index in the current pdfBytes
  displayNumber: number; // 1-based current sequence number
  rotation: number;
  selected: boolean;
  width: number;
  height: number;
  lines: string[];
  textItems: ExtractedTextItem[];
  rawText: string;
}

export interface MergeFileItem {
  id: string;
  file: File;
  name: string;
  size: number;
}

export interface PdfEditorProps {
  onBack?: () => void;
}

export const PdfEditor: React.FC<PdfEditorProps> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<PdfEditorTab>('pages');

  // Main PDF Document State
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const pdfBlobUrlRef = useRef<string | null>(null);

  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [pageCount, setPageCount] = useState<number>(0);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Viewer Controls
  const [zoom, setZoom] = useState<number>(100); // 50% to 200%
  const [previewStyle, setPreviewStyle] = useState<'visual' | 'native'>('visual');

  // Status & Notifications
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Merge Tab State
  const [mergeFiles, setMergeFiles] = useState<MergeFileItem[]>([]);

  // Split Tab State
  const [splitRange, setSplitRange] = useState<string>('1');

  // Text Annotation State
  const [textAnnotation, setTextAnnotation] = useState<string>('');
  const [annotationSize, setAnnotationSize] = useState<number>(18);
  const [annotationColor, setAnnotationColor] = useState<string>('#FD1843');
  const [annotationPage, setAnnotationPage] = useState<number>(1);
  const [annotationX, setAnnotationX] = useState<number>(50);
  const [annotationY, setAnnotationY] = useState<number>(100);

  // Watermark State
  const [watermarkText, setWatermarkText] = useState<string>('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.25);
  const [watermarkSize, setWatermarkSize] = useState<number>(44);

  // Page Numbering State
  const [pageNumberPosition, setPageNumberPosition] = useState<'bottom-center' | 'bottom-right'>('bottom-center');

  // Signature State
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [signaturePage, setSignaturePage] = useState<number>(1);
  const [sigX, setSigX] = useState<number>(60);
  const [sigY, setSigY] = useState<number>(60);
  const [sigWidth, setSigWidth] = useState<number>(160);
  const [sigHeight, setSigHeight] = useState<number>(64);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [isDraggingSignature, setIsDraggingSignature] = useState<boolean>(false);
  const sigDragStartRef = useRef<{ clientX: number; clientY: number; startX: number; startY: number } | null>(null);

  // Cleanup object URLs to avoid memory leaks
  const updatePdfBlobUrl = useCallback((bytes: Uint8Array) => {
    if (pdfBlobUrlRef.current) {
      URL.revokeObjectURL(pdfBlobUrlRef.current);
    }
    const blob = new Blob([bytes as any], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    pdfBlobUrlRef.current = url;
    setPdfBlobUrl(url);
  }, []);

  useEffect(() => {
    return () => {
      if (pdfBlobUrlRef.current) {
        URL.revokeObjectURL(pdfBlobUrlRef.current);
      }
    };
  }, []);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 5000);
  };

  // Parse and load PDF bytes into state
  const loadPdfDocument = async (bytes: Uint8Array, name: string, size?: number) => {
    try {
      setIsProcessing(true);
      setErrorMessage(null);

      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const count = doc.getPageCount();

      if (count === 0) {
        throw new Error('The PDF document contains 0 pages.');
      }

      // Extract structural and text information for authentic visual rendering
      const extracted = await extractPdfContent(bytes.buffer.slice(0) as ArrayBuffer);

      const pageItems: PageItem[] = [];
      for (let i = 0; i < count; i++) {
        const p = doc.getPage(i);
        const { width, height } = p.getSize();
        const extPage: ExtractedPage | undefined = extracted.pages[i];

        pageItems.push({
          id: `page-${i}-${Math.random().toString(36).substring(2, 7)}`,
          pageIndex: i,
          displayNumber: i + 1,
          rotation: p.getRotation().angle || 0,
          selected: false,
          width: Math.round(width),
          height: Math.round(height),
          lines: extPage ? extPage.lines : [],
          textItems: extPage ? extPage.textItems : [],
          rawText: extPage ? extPage.rawText : ''
        });
      }

      setPdfBytes(bytes);
      setFileName(name);
      if (size) setFileSize(size);
      setPageCount(count);
      setPages(pageItems);
      setCurrentPage(1);
      setAnnotationPage(1);
      setSignaturePage(1);
      setSplitRange(`1-${count}`);
      updatePdfBlobUrl(bytes);

      showStatus(`Loaded "${name}" (${count} ${count === 1 ? 'page' : 'pages'}). PDF preview is ready below.`);
    } catch (err: any) {
      console.error('PDF load error:', err);
      setErrorMessage('Failed to open PDF. The file may be password-protected or corrupted.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Upload handler for single PDF
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMessage('Please upload a valid PDF document.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      await loadPdfDocument(bytes, file.name, file.size);
    } catch (err: any) {
      setErrorMessage('Failed to read file from disk.');
    }
  };

  // Multi-page Selection
  const toggleSelectPage = (index: number) => {
    setPages(prev => prev.map((p, i) => i === index ? { ...p, selected: !p.selected } : p));
  };

  const selectAllPages = () => {
    const allSelected = pages.every(p => p.selected);
    setPages(prev => prev.map(p => ({ ...p, selected: !allSelected })));
  };

  const selectedPagesCount = useMemo(() => pages.filter(p => p.selected).length, [pages]);

  // Page Operations
  const movePage = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= pages.length) return;

    const copy = [...pages];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;

    // re-number display
    const renumbered = copy.map((p, i) => ({ ...p, displayNumber: i + 1 }));
    setPages(renumbered);
    setCurrentPage(target + 1);
    showStatus(`Moved Page ${index + 1} to position ${target + 1}. Click "Save Page Changes" to apply.`);
  };

  const rotatePage = (index: number, delta: number) => {
    setPages(prev => prev.map((p, i) => i === index ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p));
    showStatus(`Rotated Page ${index + 1}. Click "Save Page Changes" to apply.`);
  };

  const rotateSelectedPages = (delta: number) => {
    setPages(prev => prev.map(p => p.selected ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p));
    showStatus(`Rotated selected pages. Click "Save Page Changes" to apply.`);
  };

  const deleteSinglePage = async (index: number) => {
    if (pages.length <= 1) {
      setErrorMessage('Cannot delete the only page in the document.');
      return;
    }

    try {
      setIsProcessing(true);
      if (!pdfBytes) return;

      const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      srcDoc.removePage(pages[index].pageIndex);

      const newBytes = await srcDoc.save();
      await loadPdfDocument(newBytes, fileName, newBytes.length);

      const nextCurrent = Math.min(index + 1, pages.length - 1);
      setCurrentPage(Math.max(1, nextCurrent));
      showStatus(`Page ${index + 1} removed. Document preview updated.`);
    } catch (err: any) {
      console.error('Delete page error:', err);
      setErrorMessage('Failed to remove page from PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const deleteSelectedPages = async () => {
    const toDelete = pages.filter(p => p.selected);
    if (toDelete.length === 0) {
      setErrorMessage('No pages selected for deletion.');
      return;
    }
    if (toDelete.length >= pages.length) {
      setErrorMessage('Cannot delete all pages in the document. Keep at least 1 page.');
      return;
    }

    try {
      setIsProcessing(true);
      if (!pdfBytes) return;

      const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const newDoc = await PDFDocument.create();

      const remainingPages = pages.filter(p => !p.selected);
      for (const item of remainingPages) {
        const [copied] = await newDoc.copyPages(srcDoc, [item.pageIndex]);
        if (item.rotation !== 0) {
          copied.setRotation(degrees(item.rotation));
        }
        newDoc.addPage(copied);
      }

      const newBytes = await newDoc.save();
      await loadPdfDocument(newBytes, fileName, newBytes.length);
      setCurrentPage(1);
      showStatus(`Deleted ${toDelete.length} ${toDelete.length === 1 ? 'page' : 'pages'}. Document preview updated.`);
    } catch (err: any) {
      console.error('Delete selected error:', err);
      setErrorMessage('Failed to delete selected pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Commit Page Reordering and Rotations to PDF
  const applyOrganizedPages = async () => {
    if (!pdfBytes) return;
    try {
      setIsProcessing(true);
      setErrorMessage(null);

      const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const newDoc = await PDFDocument.create();

      for (const item of pages) {
        const [copied] = await newDoc.copyPages(srcDoc, [item.pageIndex]);
        if (item.rotation !== 0) {
          copied.setRotation(degrees(item.rotation));
        }
        newDoc.addPage(copied);
      }

      const updatedBytes = await newDoc.save();
      await loadPdfDocument(updatedBytes, fileName, updatedBytes.length);
      showStatus('Document structure & page rotations updated successfully.');
    } catch (err: any) {
      console.error('Apply page organization error:', err);
      setErrorMessage('Failed to update page organization.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Apply Text Annotation
  const applyTextAnnotation = async () => {
    if (!pdfBytes || !textAnnotation.trim()) {
      setErrorMessage('Please enter text to stamp on the document.');
      return;
    }
    try {
      setIsProcessing(true);
      setErrorMessage(null);

      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const targetPageNum = Math.min(doc.getPageCount(), Math.max(1, annotationPage)) - 1;
      const page = doc.getPage(targetPageNum);

      const hex = annotationColor.replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;

      page.drawText(textAnnotation.trim(), {
        x: annotationX,
        y: annotationY,
        size: annotationSize,
        font,
        color: rgb(r, g, b),
      });

      const updatedBytes = await doc.save();
      await loadPdfDocument(updatedBytes, fileName, updatedBytes.length);
      setCurrentPage(targetPageNum + 1);
      setTextAnnotation('');
      showStatus(`Text stamped onto Page ${targetPageNum + 1}. Document preview updated.`);
    } catch (err: any) {
      console.error('Annotation error:', err);
      setErrorMessage('Failed to stamp text onto page.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Apply Watermark Across Pages
  const applyWatermark = async () => {
    if (!pdfBytes || !watermarkText.trim()) {
      setErrorMessage('Please enter watermark text.');
      return;
    }
    try {
      setIsProcessing(true);
      setErrorMessage(null);

      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.HelveticaBold);

      const total = doc.getPageCount();
      for (let i = 0; i < total; i++) {
        const page = doc.getPage(i);
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(watermarkText.trim(), watermarkSize);

        page.drawText(watermarkText.trim(), {
          x: width / 2 - textWidth / 2,
          y: height / 2,
          size: watermarkSize,
          font,
          color: rgb(0.5, 0.5, 0.5),
          opacity: watermarkOpacity,
          rotate: degrees(45),
        });
      }

      const updatedBytes = await doc.save();
      await loadPdfDocument(updatedBytes, fileName, updatedBytes.length);
      showStatus(`Watermark applied across all ${total} pages. Document preview updated.`);
    } catch (err: any) {
      console.error('Watermark error:', err);
      setErrorMessage('Failed to apply watermark.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Apply Page Numbering
  const applyPageNumbers = async () => {
    if (!pdfBytes) return;
    try {
      setIsProcessing(true);
      setErrorMessage(null);

      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);

      const total = doc.getPageCount();
      for (let i = 0; i < total; i++) {
        const page = doc.getPage(i);
        const { width } = page.getSize();
        const numText = `Page ${i + 1} of ${total}`;
        const numWidth = font.widthOfTextAtSize(numText, 10);
        const xPos = pageNumberPosition === 'bottom-center' ? width / 2 - numWidth / 2 : width - numWidth - 36;

        page.drawText(numText, {
          x: xPos,
          y: 20,
          size: 10,
          font,
          color: rgb(0.3, 0.3, 0.3),
        });
      }

      const updatedBytes = await doc.save();
      await loadPdfDocument(updatedBytes, fileName, updatedBytes.length);
      showStatus(`Page numbers added to all ${total} pages. Document preview updated.`);
    } catch (err: any) {
      console.error('Page numbering error:', err);
      setErrorMessage('Failed to add page numbers.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Signature Canvas Drawing
  useEffect(() => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
  }, [activeTab]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
  };

  const drawSignature = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = sigCanvasRef.current;
    if (canvas) {
      setSignatureDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureDataUrl(null);
  };

  // Stamp Signature Onto Active Page
  const applySignatureToPdf = async () => {
    if (!pdfBytes || !signatureDataUrl) {
      setErrorMessage('Please draw your signature and ensure a PDF document is loaded.');
      return;
    }
    try {
      setIsProcessing(true);
      setErrorMessage(null);

      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const targetPageNum = Math.min(doc.getPageCount(), Math.max(1, signaturePage)) - 1;
      const page = doc.getPage(targetPageNum);

      const sigImageBytes = await fetch(signatureDataUrl).then(res => res.arrayBuffer());
      const embeddedSig = await doc.embedPng(sigImageBytes);

      page.drawImage(embeddedSig, {
        x: sigX,
        y: sigY,
        width: sigWidth,
        height: sigHeight,
      });

      const updatedBytes = await doc.save();
      await loadPdfDocument(updatedBytes, fileName, updatedBytes.length);
      setCurrentPage(targetPageNum + 1);
      showStatus(`Electronic signature placed on Page ${targetPageNum + 1}. Document preview updated.`);
    } catch (err: any) {
      console.error('Signature error:', err);
      setErrorMessage('Failed to apply signature to PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Interactive Signature Drag on Document Viewport
  const handleSignatureDragStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    setIsDraggingSignature(true);
    sigDragStartRef.current = { clientX, clientY, startX: sigX, startY: sigY };
  };

  useEffect(() => {
    const handleMove = (e: MouseEvent | TouchEvent) => {
      if (!isDraggingSignature || !sigDragStartRef.current) return;
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

      const scale = zoom / 100;
      const dx = (clientX - sigDragStartRef.current.clientX) / scale;
      const dy = (clientY - sigDragStartRef.current.clientY) / scale;

      // In PDF coordinates, Y increases upward from bottom
      const nextX = Math.max(10, Math.round(sigDragStartRef.current.startX + dx));
      const nextY = Math.max(10, Math.round(sigDragStartRef.current.startY - dy));

      setSigX(nextX);
      setSigY(nextY);
    };

    const handleUp = () => {
      setIsDraggingSignature(false);
      sigDragStartRef.current = null;
    };

    if (isDraggingSignature) {
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleUp);
      window.addEventListener('touchmove', handleMove);
      window.addEventListener('touchend', handleUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, [isDraggingSignature, zoom]);

  // Merge Tab Operations
  const handleMergeFilesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const newItems = Array.from(e.target.files)
      .filter(f => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf')
      .map(file => ({
        id: Math.random().toString(36).substring(2, 9),
        file,
        name: file.name,
        size: file.size,
      }));

    if (newItems.length === 0) {
      setErrorMessage('Please select PDF files to merge.');
      return;
    }
    setMergeFiles(prev => [...prev, ...newItems]);
    setErrorMessage(null);
  };

  const moveMergeFile = (index: number, direction: 'up' | 'down') => {
    setMergeFiles(prev => {
      const copy = [...prev];
      const target = direction === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= copy.length) return prev;
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const removeMergeFile = (id: string) => {
    setMergeFiles(prev => prev.filter(f => f.id !== id));
  };

  const executeMerge = async () => {
    if (mergeFiles.length < 2) {
      setErrorMessage('Please add at least 2 PDF files to merge.');
      return;
    }
    try {
      setIsProcessing(true);
      setErrorMessage(null);
      const mergedPdf = await PDFDocument.create();

      for (const item of mergeFiles) {
        const buffer = await item.file.arrayBuffer();
        const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
        const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copiedPages.forEach(p => mergedPdf.addPage(p));
      }

      const outBytes = await mergedPdf.save();
      await loadPdfDocument(outBytes, 'merged_document.pdf', outBytes.length);
      setActiveTab('pages');
      showStatus('PDFs merged successfully! You can inspect the merged document before downloading.');
    } catch (err: any) {
      console.error('Merge error:', err);
      setErrorMessage('Failed to merge PDF documents.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Split Tab Operations
  const executeSplit = async () => {
    if (!pdfBytes) {
      setErrorMessage('Upload a PDF first.');
      return;
    }
    try {
      setIsProcessing(true);
      setErrorMessage(null);

      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const total = doc.getPageCount();
      const indicesToKeep = new Set<number>();

      // Check if any thumbnail checkboxes are selected
      const selectedIndices = pages.filter(p => p.selected).map(p => p.pageIndex);
      if (selectedIndices.length > 0) {
        selectedIndices.forEach(idx => indicesToKeep.add(idx));
      } else {
        // Parse range string e.g. "1-3, 5, 7-8"
        const parts = splitRange.split(',');
        for (const part of parts) {
          const trimmed = part.trim();
          if (trimmed.includes('-')) {
            const [startStr, endStr] = trimmed.split('-');
            const start = Math.max(1, parseInt(startStr, 10));
            const end = Math.min(total, parseInt(endStr, 10));
            if (!isNaN(start) && !isNaN(end)) {
              for (let i = start; i <= end; i++) indicesToKeep.add(i - 1);
            }
          } else {
            const pageNum = parseInt(trimmed, 10);
            if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= total) {
              indicesToKeep.add(pageNum - 1);
            }
          }
        }
      }

      if (indicesToKeep.size === 0) {
        setErrorMessage('Invalid page range or no pages selected.');
        setIsProcessing(false);
        return;
      }

      const newPdf = await PDFDocument.create();
      const copied = await newPdf.copyPages(doc, Array.from(indicesToKeep).sort((a, b) => a - b));
      copied.forEach(p => newPdf.addPage(p));

      const outBytes = await newPdf.save();
      const splitName = `${fileName.replace(/\.pdf$/i, '')}_extracted.pdf`;
      await loadPdfDocument(outBytes, splitName, outBytes.length);
      setActiveTab('pages');
      showStatus(`Extracted ${copied.length} ${copied.length === 1 ? 'page' : 'pages'} into editor. Inspect before downloading.`);
    } catch (err: any) {
      console.error('Split error:', err);
      setErrorMessage('Failed to extract pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Download Action
  const downloadCurrentDocument = () => {
    if (!pdfBytes) {
      setErrorMessage('No document loaded to download.');
      return;
    }
    const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showStatus(`Downloaded "${a.download}".`);
  };

  const handleResetDocument = () => {
    if (pdfBlobUrlRef.current) {
      URL.revokeObjectURL(pdfBlobUrlRef.current);
      pdfBlobUrlRef.current = null;
    }
    setPdfBytes(null);
    setPdfBlobUrl(null);
    setFileName('');
    setFileSize(0);
    setPageCount(0);
    setPages([]);
    setCurrentPage(1);
    setErrorMessage(null);
    setStatusMessage(null);
  };

  // Current active page details
  const activePageItem = pages[currentPage - 1];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <ToolBackButton onBack={onBack} />
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            PDF Editor
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Inspect documents, organize pages, merge and split files, stamp text, and draw electronic signatures.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {pdfBytes && (
            <>
              <button
                type="button"
                onClick={downloadCurrentDocument}
                disabled={isProcessing}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>

              <button
                type="button"
                onClick={handleResetDocument}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs text-slate-700 hover:text-slate-900 transition-colors cursor-pointer shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Close Document</span>
              </button>
            </>
          )}

          <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 text-xs font-semibold cursor-pointer transition-colors shadow-sm">
            <Upload className="w-3.5 h-3.5 text-[#FD1843]" />
            <span>{pdfBytes ? 'Open Another PDF' : 'Upload PDF'}</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={handlePdfUpload}
            />
          </label>
        </div>
      </div>

      {/* Status & Error Alerts */}
      {statusMessage && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          <Check className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* MAIN DOCUMENT WORKSPACE OR EMPTY UPLOAD CARD */}
      {pdfBytes ? (
        <div className="space-y-4">
          {/* Document Top Bar: Page navigation & Zoom Controls */}
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
            {/* Left: Document info */}
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900 truncate max-w-[200px] sm:max-w-[280px]" title={fileName}>
                {fileName}
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                ({pageCount} {pageCount === 1 ? 'page' : 'pages'} • {Math.round(fileSize / 1024) || Math.round(pdfBytes.length / 1024)} KB)
              </span>
            </div>

            {/* Middle: Page navigation */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                title="Previous page"
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1 text-slate-700">
                <span>Page</span>
                <input
                  type="number"
                  min={1}
                  max={pageCount}
                  value={currentPage}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!isNaN(val) && val >= 1 && val <= pageCount) setCurrentPage(val);
                  }}
                  className="w-12 h-7 text-center font-mono border border-slate-200 rounded-md focus:border-[#FD1843] focus:outline-none"
                />
                <span className="text-slate-500">of {pageCount}</span>
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(pageCount, p + 1))}
                disabled={currentPage >= pageCount}
                title="Next page"
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Right: Zoom & Preview Mode Controls */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setZoom(z => Math.max(50, z - 15))}
                  disabled={zoom <= 50}
                  title="Zoom out"
                  className="p-1 rounded text-slate-600 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono w-10 text-center text-slate-700">{zoom}%</span>
                <button
                  type="button"
                  onClick={() => setZoom(z => Math.min(200, z + 15))}
                  disabled={zoom >= 200}
                  title="Zoom in"
                  className="p-1 rounded text-slate-600 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewStyle('visual')}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                    previewStyle === 'visual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Visual Inspector
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewStyle('native')}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                    previewStyle === 'native' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Native View
                </button>
              </div>

              <button
                type="button"
                onClick={() => setZoom(100)}
                title="Reset zoom to 100%"
                className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] text-slate-700 cursor-pointer"
              >
                Fit Page
              </button>
            </div>
          </div>

          {/* Document Work Area: Visual Page Thumbnails on Left + Document Viewport on Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Visual Page Thumbnails Panel */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-3 space-y-3 shadow-sm max-h-[720px] flex flex-col">
              {/* Thumbnails Header & Multi-select Toolbar */}
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-900 text-xs">Pages Overview</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono font-medium">
                    {pageCount}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={selectAllPages}
                  className="text-[11px] text-[#FD1843] hover:underline font-medium cursor-pointer"
                >
                  {pages.every(p => p.selected) ? 'Deselect All' : 'Select All'}
                </button>
              </div>

              {/* Batch selection action buttons if any pages are selected */}
              {selectedPagesCount > 0 && (
                <div className="flex items-center justify-between p-2 rounded-lg bg-rose-50 border border-rose-100 text-[11px] shrink-0">
                  <span className="text-[#FD1843] font-medium">
                    {selectedPagesCount} {selectedPagesCount === 1 ? 'page' : 'pages'} selected
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => rotateSelectedPages(90)}
                      title="Rotate selected pages 90° CW"
                      className="px-2 py-1 rounded bg-white border border-slate-200 text-slate-700 hover:text-slate-900 text-[10px] font-medium cursor-pointer"
                    >
                      Rotate 90°
                    </button>
                    <button
                      type="button"
                      onClick={deleteSelectedPages}
                      title="Delete selected pages"
                      className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-medium cursor-pointer hover:bg-rose-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}

              {/* Thumbnails Scrollable Rail */}
              <div className="overflow-y-auto space-y-3 pr-1 flex-1 min-h-[300px]">
                {pages.map((p, idx) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      setCurrentPage(idx + 1);
                      setAnnotationPage(idx + 1);
                      setSignaturePage(idx + 1);
                    }}
                    className={`group relative p-2.5 rounded-xl border transition-all cursor-pointer ${
                      currentPage === idx + 1
                        ? 'border-[#FD1843] bg-rose-50/30 shadow-xs ring-1 ring-[#FD1843]/30'
                        : p.selected
                        ? 'border-rose-300 bg-rose-50/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    {/* Header of thumbnail item */}
                    <div className="flex items-center justify-between text-xs mb-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelectPage(idx);
                          }}
                          className="text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {p.selected ? (
                            <CheckSquare className="w-3.5 h-3.5 text-[#FD1843]" />
                          ) : (
                            <Square className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span className="font-semibold text-slate-800 text-[11px]">
                          Page {idx + 1}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono">
                        {p.rotation !== 0 && (
                          <span className="text-[#FD1843] font-medium">{p.rotation}°</span>
                        )}
                        <span>{p.width}×{p.height}</span>
                      </div>
                    </div>

                    {/* Actual Visual Representation of Page Content */}
                    <div
                      className="aspect-[3/4] bg-white border border-slate-200 rounded-lg p-2.5 flex flex-col justify-between overflow-hidden shadow-xs relative select-none"
                      style={{
                        transform: p.rotation !== 0 ? `rotate(${p.rotation}deg)` : undefined,
                        transformOrigin: 'center center'
                      }}
                    >
                      {/* Realistic Page Header & Text Representation */}
                      <div className="space-y-1.5 w-full">
                        {p.lines && p.lines.length > 0 ? (
                          p.lines.slice(0, 7).map((line, lIdx) => (
                            <div
                              key={lIdx}
                              className={`truncate leading-tight font-serif ${
                                lIdx === 0 ? 'text-[9px] font-bold text-slate-800' : 'text-[7.5px] text-slate-600'
                              }`}
                            >
                              {line}
                            </div>
                          ))
                        ) : (
                          <div className="h-full flex flex-col items-center justify-center text-center p-2 text-slate-400">
                            <FileText className="w-6 h-6 text-slate-300 mb-1" />
                            <span className="text-[9px]">Document Content</span>
                          </div>
                        )}
                      </div>

                      {/* Miniature Page Footer Indicator */}
                      <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[7px] text-slate-400 font-mono">
                        <span>RagVerse</span>
                        <span>{idx + 1} / {pageCount}</span>
                      </div>
                    </div>

                    {/* Quick Thumbnail Action Controls */}
                    <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 text-slate-500">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            movePage(idx, 'up');
                          }}
                          disabled={idx === 0}
                          title="Move page earlier"
                          className="p-1 rounded hover:bg-slate-200 text-slate-600 disabled:opacity-20 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            movePage(idx, 'down');
                          }}
                          disabled={idx === pages.length - 1}
                          title="Move page later"
                          className="p-1 rounded hover:bg-slate-200 text-slate-600 disabled:opacity-20 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            rotatePage(idx, 90);
                          }}
                          title="Rotate 90° CW"
                          className="p-1 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                        >
                          <RotateCw className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSinglePage(idx);
                        }}
                        title="Delete page"
                        className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Commit Reorder / Rotations button if modified */}
              <button
                type="button"
                onClick={applyOrganizedPages}
                disabled={isProcessing}
                className="w-full h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Save Page Changes</span>
              </button>
            </div>

            {/* RIGHT / MAIN COLUMN: In-App Document Preview Viewport */}
            <div className="lg:col-span-8 flex flex-col items-center justify-start bg-slate-100/70 border border-slate-200 rounded-2xl p-4 sm:p-6 min-h-[580px] max-h-[720px] overflow-auto relative shadow-inner">
              {previewStyle === 'native' && pdfBlobUrl ? (
                <object
                  data={`${pdfBlobUrl}#page=${currentPage}&toolbar=0&navpanes=0`}
                  type="application/pdf"
                  className="w-full h-[640px] rounded-lg border border-slate-200 shadow-sm bg-white"
                >
                  <p className="p-4 text-xs text-slate-500">Document preview loading...</p>
                </object>
              ) : activePageItem ? (
                <div
                  className="relative transition-all duration-150 origin-top shadow-xl border border-slate-200/90 rounded-sm bg-white"
                  style={{
                    width: `${Math.round((activePageItem.width || 595) * (zoom / 100))}px`,
                    minHeight: `${Math.round((activePageItem.height || 842) * (zoom / 100))}px`,
                    transform: activePageItem.rotation !== 0 ? `rotate(${activePageItem.rotation}deg)` : undefined,
                    transformOrigin: 'center center'
                  }}
                >
                  {/* Authentic Document Canvas Rendering */}
                  <div
                    className="p-8 sm:p-12 w-full h-full flex flex-col justify-between relative overflow-hidden select-text text-slate-900"
                    style={{
                      minHeight: `${Math.round((activePageItem.height || 842) * (zoom / 100))}px`,
                    }}
                  >
                    {/* Render Text Lines & Content authentically */}
                    <div className="space-y-3 w-full">
                      {activePageItem.lines && activePageItem.lines.length > 0 ? (
                        activePageItem.lines.map((line, lIdx) => (
                          <div
                            key={lIdx}
                            className={`leading-relaxed font-serif ${
                              lIdx === 0
                                ? 'text-lg sm:text-xl font-bold text-slate-900 pb-2 border-b border-slate-200'
                                : lIdx < 3
                                ? 'text-sm font-semibold text-slate-800'
                                : 'text-xs text-slate-700'
                            }`}
                          >
                            {line}
                          </div>
                        ))
                      ) : (
                        <div className="py-24 text-center text-slate-400 space-y-2">
                          <FileText className="w-12 h-12 mx-auto text-slate-300" />
                          <p className="text-sm font-medium">Page {currentPage} of {fileName}</p>
                          <p className="text-xs text-slate-500">Document content visual inspection preview.</p>
                        </div>
                      )}
                    </div>

                    {/* Footer on Document Sheet */}
                    <div className="pt-4 mt-8 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                      <span>{fileName}</span>
                      <span>Page {currentPage} of {pageCount}</span>
                    </div>

                    {/* LIVE INTERACTIVE WATERMARK OVERLAY */}
                    {activeTab === 'annotate' && watermarkText.trim() && (
                      <div
                        className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden"
                        style={{ opacity: watermarkOpacity }}
                      >
                        <span
                          className="font-bold font-sans text-slate-500 uppercase tracking-widest text-center"
                          style={{
                            fontSize: `${Math.round(watermarkSize * (zoom / 100))}px`,
                            transform: 'rotate(-45deg)',
                          }}
                        >
                          {watermarkText}
                        </span>
                      </div>
                    )}

                    {/* LIVE INTERACTIVE SIGNATURE OVERLAY (Draggable) */}
                    {activeTab === 'signature' && signatureDataUrl && signaturePage === currentPage && (
                      <div
                        onMouseDown={handleSignatureDragStart}
                        onTouchStart={handleSignatureDragStart}
                        className={`absolute border-2 border-dashed border-[#FD1843] bg-white/90 p-1 rounded cursor-move shadow-lg select-none ${
                          isDraggingSignature ? 'ring-2 ring-[#FD1843]/50' : ''
                        }`}
                        style={{
                          left: `${Math.round(sigX * (zoom / 100))}px`,
                          bottom: `${Math.round(sigY * (zoom / 100))}px`,
                          width: `${Math.round(sigWidth * (zoom / 100))}px`,
                          height: `${Math.round(sigHeight * (zoom / 100))}px`,
                        }}
                      >
                        <img
                          src={signatureDataUrl}
                          alt="Signature placement"
                          className="w-full h-full object-contain pointer-events-none"
                        />
                        <span className="absolute -top-5 left-0 text-[10px] bg-[#FD1843] text-white px-1.5 py-0.5 rounded font-mono whitespace-nowrap shadow">
                          Signature (drag to position)
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center text-slate-400">
                  <FileText className="w-10 h-10 text-slate-300 mb-2" />
                  <p className="text-xs">No active page selected.</p>
                </div>
              )}
            </div>
          </div>

          {/* EDITING OPERATIONS TABS */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            {/* Tab navigation buttons */}
            <div className="flex items-center overflow-x-auto space-x-1 p-1 bg-slate-50 border border-slate-200 rounded-lg text-xs w-full sm:w-fit">
              <button
                type="button"
                onClick={() => setActiveTab('pages')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'pages' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Files className="w-3.5 h-3.5" />
                <span>Page Operations</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('signature')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'signature' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Electronic Signature</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('annotate')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'annotate' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Stamp className="w-3.5 h-3.5" />
                <span>Text, Watermark & Numbers</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('merge')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'merge' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Merge PDFs</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('split')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'split' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Split & Extract</span>
              </button>
            </div>

            {/* TAB 1: Pages & Organization */}
            {activeTab === 'pages' && (
              <div className="space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div>
                    <span className="font-semibold text-slate-800">Visual Page Selection & Actions</span>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Select pages from the left thumbnail rail to delete, rotate, or reorder. You can inspect the updated preview before saving or downloading.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => rotatePage(currentPage - 1, 90)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                    >
                      Rotate Active ({currentPage}) 90°
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSinglePage(currentPage - 1)}
                      className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium cursor-pointer"
                    >
                      Delete Active ({currentPage})
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Electronic Signature */}
            {activeTab === 'signature' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 text-xs">
                {/* Signature Pad on Left */}
                <div className="md:col-span-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">Draw Your Signature</span>
                    <button
                      type="button"
                      onClick={clearSignature}
                      className="text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Clear Pad
                    </button>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-white touch-none shadow-inner">
                    <canvas
                      ref={sigCanvasRef}
                      width={420}
                      height={150}
                      onMouseDown={startDrawing}
                      onMouseMove={drawSignature}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={drawSignature}
                      onTouchEnd={stopDrawing}
                      className="w-full h-[150px] cursor-crosshair block bg-slate-50/50"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Draw signature above, then drag the preview box directly onto your document to position it.
                  </p>
                </div>

                {/* Placement Controls on Right */}
                <div className="md:col-span-6 space-y-3">
                  <span className="font-semibold text-slate-800 block">Position & Placement</span>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-slate-600 block mb-1">Target Page</label>
                      <input
                        type="number"
                        min={1}
                        max={pageCount}
                        value={signaturePage}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10) || 1;
                          setSignaturePage(val);
                          setCurrentPage(val);
                        }}
                        className="w-full h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:outline-none rounded-lg px-2.5 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-1">Width (px)</label>
                      <input
                        type="number"
                        min={50}
                        max={400}
                        value={sigWidth}
                        onChange={(e) => setSigWidth(parseInt(e.target.value, 10) || 160)}
                        className="w-full h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:outline-none rounded-lg px-2.5 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-1">Height (px)</label>
                      <input
                        type="number"
                        min={20}
                        max={300}
                        value={sigHeight}
                        onChange={(e) => setSigHeight(parseInt(e.target.value, 10) || 64)}
                        className="w-full h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:outline-none rounded-lg px-2.5 text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-600 block mb-1">Position X (px)</label>
                      <input
                        type="number"
                        value={sigX}
                        onChange={(e) => setSigX(parseInt(e.target.value, 10) || 0)}
                        className="w-full h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:outline-none rounded-lg px-2.5 text-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-1">Position Y (from bottom px)</label>
                      <input
                        type="number"
                        value={sigY}
                        onChange={(e) => setSigY(parseInt(e.target.value, 10) || 0)}
                        className="w-full h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:outline-none rounded-lg px-2.5 text-slate-900 font-mono"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={applySignatureToPdf}
                    disabled={isProcessing || !signatureDataUrl}
                    className="w-full h-9 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] disabled:opacity-50 text-white font-medium flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer mt-2"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>Apply Signature to Page {signaturePage}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: Text, Watermark & Page Numbers */}
            {activeTab === 'annotate' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                {/* Custom Text Stamp Section */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3 md:col-span-2">
                  <span className="font-semibold text-slate-800 block">Stamp Custom Text Onto Page</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={textAnnotation}
                      onChange={(e) => setTextAnnotation(e.target.value)}
                      placeholder="Enter text to stamp on page..."
                      className="sm:col-span-2 h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:outline-none rounded-lg px-2.5 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={applyTextAnnotation}
                      disabled={isProcessing || !textAnnotation.trim()}
                      className="h-8 px-3 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white font-medium disabled:opacity-50 cursor-pointer shadow-sm"
                    >
                      Stamp Text to Page {annotationPage}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] text-slate-600 items-end">
                    <div>
                      <label className="block mb-0.5">Page</label>
                      <input
                        type="number"
                        min={1}
                        max={pageCount}
                        value={annotationPage}
                        onChange={(e) => setAnnotationPage(parseInt(e.target.value, 10) || 1)}
                        className="w-full h-7 bg-white border border-slate-200 rounded px-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block mb-0.5">Size (px)</label>
                      <input
                        type="number"
                        min={10}
                        max={72}
                        value={annotationSize}
                        onChange={(e) => setAnnotationSize(parseInt(e.target.value, 10) || 18)}
                        className="w-full h-7 bg-white border border-slate-200 rounded px-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block mb-0.5">X Position</label>
                      <input
                        type="number"
                        value={annotationX}
                        onChange={(e) => setAnnotationX(parseInt(e.target.value, 10) || 0)}
                        className="w-full h-7 bg-white border border-slate-200 rounded px-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block mb-0.5">Y Position</label>
                      <input
                        type="number"
                        value={annotationY}
                        onChange={(e) => setAnnotationY(parseInt(e.target.value, 10) || 0)}
                        className="w-full h-7 bg-white border border-slate-200 rounded px-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block mb-0.5">Color</label>
                      <div className="flex items-center gap-1.5 h-7">
                        <input
                          type="color"
                          value={annotationColor}
                          onChange={(e) => setAnnotationColor(e.target.value)}
                          className="w-7 h-7 rounded border border-slate-200 bg-transparent cursor-pointer p-0"
                        />
                        <span className="font-mono text-[10px] text-slate-700">{annotationColor}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Watermark Section */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                  <span className="font-semibold text-slate-800 block">Full Document Watermark</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      placeholder="e.g. CONFIDENTIAL, DRAFT"
                      className="flex-1 h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:outline-none rounded-lg px-2.5 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={applyWatermark}
                      disabled={isProcessing || !watermarkText.trim()}
                      className="h-8 px-3 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white font-medium disabled:opacity-50 cursor-pointer shadow-sm"
                    >
                      Apply Watermark
                    </button>
                  </div>

                  <div className="flex items-center gap-4 text-[11px] text-slate-600">
                    <span>Opacity: {Math.round(watermarkOpacity * 100)}%</span>
                    <input
                      type="range"
                      min={0.1}
                      max={0.7}
                      step={0.05}
                      value={watermarkOpacity}
                      onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                      className="w-24 accent-[#FD1843]"
                    />
                    <span>Size: {watermarkSize}px</span>
                    <input
                      type="range"
                      min={24}
                      max={72}
                      step={2}
                      value={watermarkSize}
                      onChange={(e) => setWatermarkSize(parseInt(e.target.value, 10))}
                      className="w-20 accent-[#FD1843]"
                    />
                  </div>
                </div>

                {/* Page Numbering Section */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                  <span className="font-semibold text-slate-800 block">Add Page Numbering</span>
                  <p className="text-[11px] text-slate-500">
                    Prints &quot;Page X of {pageCount}&quot; on every page of the document.
                  </p>
                  <div className="flex gap-2">
                    <select
                      value={pageNumberPosition}
                      onChange={(e: any) => setPageNumberPosition(e.target.value)}
                      className="flex-1 h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:outline-none rounded-lg px-2.5 text-slate-900"
                    >
                      <option value="bottom-center">Bottom Center</option>
                      <option value="bottom-right">Bottom Right</option>
                    </select>
                    <button
                      type="button"
                      onClick={applyPageNumbers}
                      disabled={isProcessing}
                      className="h-8 px-3 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white font-medium disabled:opacity-50 cursor-pointer shadow-sm"
                    >
                      Add Numbers
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Merge PDFs */}
            {activeTab === 'merge' && (
              <div className="space-y-4 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold text-slate-800">Merge Additional PDF Files</span>
                    <p className="text-[11px] text-slate-600">
                      Combine multiple PDF documents into this workspace. You can inspect the merged result before downloading.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer shadow-sm">
                    <Plus className="w-3.5 h-3.5 text-[#FD1843]" />
                    <span>Select Files to Merge</span>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,application/pdf"
                      className="hidden"
                      onChange={handleMergeFilesUpload}
                    />
                  </label>
                </div>

                {mergeFiles.length > 0 && (
                  <div className="space-y-2">
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                      {mergeFiles.map((item, idx) => (
                        <div key={item.id} className="p-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-5 text-center text-slate-400 font-mono text-[10px]">{idx + 1}.</span>
                            <span className="font-medium text-slate-800 truncate max-w-xs">{item.name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">({Math.round(item.size / 1024)} KB)</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveMergeFile(idx, 'up')}
                              disabled={idx === 0}
                              className="p-1 rounded hover:bg-slate-100 text-slate-600 disabled:opacity-20 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveMergeFile(idx, 'down')}
                              disabled={idx === mergeFiles.length - 1}
                              className="p-1 rounded hover:bg-slate-100 text-slate-600 disabled:opacity-20 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeMergeFile(item.id)}
                              className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={executeMerge}
                      disabled={isProcessing || mergeFiles.length < 2}
                      className="w-full h-9 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] disabled:opacity-50 text-white font-medium flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Merge {mergeFiles.length} Files into Editor</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: Split & Extract */}
            {activeTab === 'split' && (
              <div className="space-y-3 text-xs max-w-lg">
                <span className="font-semibold text-slate-800 block">Extract Pages to New Document</span>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Select pages from the left thumbnail rail checkboxes, or type a page range below (e.g. 1-2, 4). The extracted document will open immediately in the editor for inspection.
                </p>

                <div className="space-y-1.5">
                  <label className="text-slate-600 block">Page Range</label>
                  <input
                    type="text"
                    value={splitRange}
                    onChange={(e) => setSplitRange(e.target.value)}
                    placeholder="e.g. 1-3, 5"
                    className="w-full h-8 bg-white border border-slate-200 focus:border-[#FD1843] focus:outline-none rounded-lg px-2.5 text-slate-900 font-mono"
                  />
                </div>

                <button
                  type="button"
                  onClick={executeSplit}
                  disabled={isProcessing}
                  className="h-9 px-4 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] disabled:opacity-50 text-white font-medium flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Extract Pages into Editor</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Empty Upload Card (When no PDF is currently loaded) */
        <div className="flex flex-col items-center justify-center p-12 sm:p-16 text-center bg-white border border-dashed border-rose-200 rounded-2xl shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-[#FD1843] shadow-xs">
            <FileText className="w-7 h-7 text-[#FD1843]" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              Upload a PDF to Open the In-App Document Editor
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              Inspect every page visually before editing. Reorder pages, remove unwanted sheets, rotate orientations, stamp text, and apply electronic signatures client-side.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors">
            <Upload className="w-4 h-4" />
            <span>Select PDF Document</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={handlePdfUpload}
            />
          </label>
        </div>
      )}
    </div>
  );
};
