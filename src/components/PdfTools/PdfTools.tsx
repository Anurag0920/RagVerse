import React, { useState } from 'react';
import {
  FileText,
  Upload,
  Merge,
  Scissors,
  RotateCw,
  Stamp,
  Images,
  Download,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Sparkles,
  FileCheck
} from 'lucide-react';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';

type PdfSubTool = 'merge' | 'split' | 'rotate' | 'watermark' | 'imgToPdf';

interface PdfFileItem {
  id: string;
  file: File;
  name: string;
  size: number;
}

export const PdfTools: React.FC = () => {
  const [activeTool, setActiveTool] = useState<PdfSubTool>('merge');

  // Merge state
  const [mergeFiles, setMergeFiles] = useState<PdfFileItem[]>([]);

  // Split state
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitRange, setSplitRange] = useState<string>('1-2');
  const [splitTotalPages, setSplitTotalPages] = useState<number>(0);

  // Rotate state
  const [rotateFile, setRotateFile] = useState<File | null>(null);
  const [rotateAngle, setRotateAngle] = useState<number>(90);
  const [rotateTotalPages, setRotateTotalPages] = useState<number>(0);

  // Watermark state
  const [watermarkFile, setWatermarkFile] = useState<File | null>(null);
  const [watermarkText, setWatermarkText] = useState<string>('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.3);
  const [watermarkSize, setWatermarkSize] = useState<number>(42);

  // Images to PDF state
  const [imageFiles, setImageFiles] = useState<File[]>([]);

  // Processing state
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const createDemoPdf = async (title: string = 'RagVerse Document') => {
    const pdfDoc = await PDFDocument.create();
    const timesRomanFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const page1 = pdfDoc.addPage([600, 400]);
    page1.drawText(`${title} - Page 1`, {
      x: 50,
      y: 320,
      size: 26,
      font: timesRomanFont,
      color: rgb(0.26, 0.22, 0.79),
    });
    page1.drawText('This sample document is created directly in the browser via pdf-lib.', {
      x: 50,
      y: 280,
      size: 13,
      font: helvetica,
      color: rgb(0.2, 0.2, 0.2),
    });
    page1.drawText('You can test PDF Merging, Page Splitting, Rotation and Watermarking!', {
      x: 50,
      y: 250,
      size: 12,
      font: helvetica,
      color: rgb(0.4, 0.4, 0.4),
    });

    const page2 = pdfDoc.addPage([600, 400]);
    page2.drawText(`${title} - Page 2`, {
      x: 50,
      y: 320,
      size: 26,
      font: timesRomanFont,
      color: rgb(0.85, 0.2, 0.5),
    });
    page2.drawText('Second page containing additional test notes and graphics.', {
      x: 50,
      y: 280,
      size: 13,
      font: helvetica,
      color: rgb(0.2, 0.2, 0.2),
    });

    const pdfBytes = await pdfDoc.save();
    return new File([pdfBytes as any], `${title.toLowerCase().replace(/\s+/g, '-')}.pdf`, { type: 'application/pdf' });
  };

  const handleMergeFilesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newItems: PdfFileItem[] = files.map((f) => ({
      id: Math.random().toString(36).substr(2, 9),
      file: f,
      name: f.name,
      size: f.size,
    }));
    setMergeFiles((prev) => [...prev, ...newItems]);
  };

  const loadSampleMergePdfs = async () => {
    setIsProcessing(true);
    const fileA = await createDemoPdf('RagVerse Report Part 1');
    const fileB = await createDemoPdf('RagVerse Appendix Part 2');
    setMergeFiles([
      { id: '1', file: fileA, name: fileA.name, size: fileA.size },
      { id: '2', file: fileB, name: fileB.name, size: fileB.size },
    ]);
    setIsProcessing(false);
  };

  const moveMergeFile = (index: number, direction: 'up' | 'down') => {
    const newArr = [...mergeFiles];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= newArr.length) return;
    const temp = newArr[index];
    newArr[index] = newArr[targetIdx];
    newArr[targetIdx] = temp;
    setMergeFiles(newArr);
  };

  const removeMergeFile = (id: string) => {
    setMergeFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const executeMerge = async () => {
    if (mergeFiles.length < 2) return;
    setIsProcessing(true);
    try {
      const mergedPdf = await PDFDocument.create();
      for (const item of mergeFiles) {
        const arrayBuffer = await item.file.arrayBuffer();
        const pdf = await PDFDocument.load(arrayBuffer);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }

      const mergedPdfBytes = await mergedPdf.save();
      downloadBlob(new Blob([mergedPdfBytes as any], { type: 'application/pdf' }), 'merged-ragverse-doc.pdf');
      showSuccess('PDFs merged successfully!');
    } catch (err) {
      console.error(err);
      alert('Error merging PDFs. Please check file format.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSplitUpload = async (file: File) => {
    try {
      setSplitFile(file);
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer);
      setSplitTotalPages(pdf.getPageCount());
      setSplitRange(`1-${Math.min(pdf.getPageCount(), 2)}`);
    } catch (e: any) {
      if (e?.message?.toLowerCase().includes('password') || e?.message?.toLowerCase().includes('encrypted')) {
        alert('This PDF is encrypted or password-protected. Please remove password protection before editing.');
      } else {
        alert('Invalid or corrupted PDF file.');
      }
    }
  };

  const executeSplit = async () => {
    if (!splitFile) return;
    setIsProcessing(true);
    try {
      const arrayBuffer = await splitFile.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer);
      const total = pdf.getPageCount();

      const pagesToExtract = new Set<number>();
      const parts = splitRange.split(',').map((s) => s.trim());

      for (const part of parts) {
        if (part.includes('-')) {
          const [start, end] = part.split('-').map((n) => parseInt(n));
          if (!isNaN(start) && !isNaN(end)) {
            for (let i = start; i <= end; i++) {
              if (i >= 1 && i <= total) pagesToExtract.add(i - 1);
            }
          }
        } else {
          const pageNum = parseInt(part);
          if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= total) {
            pagesToExtract.add(pageNum - 1);
          }
        }
      }

      const targetIndices = Array.from(pagesToExtract).sort((a, b) => a - b);
      if (targetIndices.length === 0) {
        alert('Please specify a valid page range.');
        setIsProcessing(false);
        return;
      }

      const newPdf = await PDFDocument.create();
      const copiedPages = await newPdf.copyPages(pdf, targetIndices);
      copiedPages.forEach((page) => newPdf.addPage(page));

      const newPdfBytes = await newPdf.save();
      downloadBlob(new Blob([newPdfBytes as any], { type: 'application/pdf' }), `split-${splitFile.name}`);
      showSuccess(`Extracted ${targetIndices.length} page(s) successfully!`);
    } catch (err) {
      console.error(err);
      alert('Failed to split PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRotateUpload = async (file: File) => {
    try {
      setRotateFile(file);
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer);
      setRotateTotalPages(pdf.getPageCount());
    } catch (e: any) {
      if (e?.message?.toLowerCase().includes('password') || e?.message?.toLowerCase().includes('encrypted')) {
        alert('This PDF is encrypted or password-protected. Please remove password protection before editing.');
      } else {
        alert('Invalid or corrupted PDF file.');
      }
    }
  };

  const executeRotate = async () => {
    if (!rotateFile) return;
    setIsProcessing(true);
    try {
      const arrayBuffer = await rotateFile.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer);
      const pages = pdf.getPages();

      pages.forEach((page) => {
        const currentRotation = page.getRotation().angle;
        page.setRotation(degrees((currentRotation + rotateAngle) % 360));
      });

      const rotatedPdfBytes = await pdf.save();
      downloadBlob(new Blob([rotatedPdfBytes as any], { type: 'application/pdf' }), `rotated-${rotateFile.name}`);
      showSuccess(`Rotated ${pages.length} pages by ${rotateAngle}°!`);
    } catch (err) {
      console.error(err);
      alert('Failed to rotate PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const executeWatermark = async () => {
    if (!watermarkFile || !watermarkText) return;
    setIsProcessing(true);
    try {
      const arrayBuffer = await watermarkFile.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer);
      const font = await pdf.embedFont(StandardFonts.HelveticaBold);
      const pages = pdf.getPages();

      pages.forEach((page) => {
        const { width, height } = page.getSize();
        page.drawText(watermarkText, {
          x: width / 4,
          y: height / 2,
          size: watermarkSize,
          font: font,
          color: rgb(0.8, 0.2, 0.2),
          opacity: watermarkOpacity,
          rotate: degrees(45),
        });
      });

      const watermarkedPdfBytes = await pdf.save();
      downloadBlob(new Blob([watermarkedPdfBytes as any], { type: 'application/pdf' }), `watermarked-${watermarkFile.name}`);
      showSuccess('Watermark stamped on all pages!');
    } catch (err) {
      console.error(err);
      alert('Failed to watermark PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImageFilesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setImageFiles((prev) => [...prev, ...files]);
  };

  const decodeImageToSupportedPng = async (file: File): Promise<Uint8Array> => {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/') && !file.name.match(/\.(png|jpe?g|webp|svg|gif|bmp)$/i)) {
        return reject(new Error(`"${file.name}" is not a recognized image format.`));
      }

      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 800;
          canvas.height = img.naturalHeight || 600;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return reject(new Error(`Could not initialize canvas context for "${file.name}".`));
          }
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(async (blob) => {
            if (!blob) {
              return reject(new Error(`Failed to decode raster data for "${file.name}".`));
            }
            const buf = await blob.arrayBuffer();
            resolve(new Uint8Array(buf));
          }, 'image/png');
        } catch (err) {
          reject(err);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error(`Unable to decode "${file.name}". The file may be corrupted or unsupported.`));
      };

      img.src = objectUrl;
    });
  };

  const executeImagesToPdf = async () => {
    if (imageFiles.length === 0) return;
    setIsProcessing(true);
    try {
      const pdfDoc = await PDFDocument.create();

      for (const imgFile of imageFiles) {
        let embeddedImage;
        const isPng = imgFile.type === 'image/png' || imgFile.name.toLowerCase().endsWith('.png');
        const isJpg = imgFile.type === 'image/jpeg' || imgFile.type === 'image/jpg' || imgFile.name.toLowerCase().match(/\.jpe?g$/);

        if (isPng) {
          try {
            const arrayBuffer = await imgFile.arrayBuffer();
            embeddedImage = await pdfDoc.embedPng(arrayBuffer);
          } catch {
            const safeBuffer = await decodeImageToSupportedPng(imgFile);
            embeddedImage = await pdfDoc.embedPng(safeBuffer);
          }
        } else if (isJpg) {
          try {
            const arrayBuffer = await imgFile.arrayBuffer();
            embeddedImage = await pdfDoc.embedJpg(arrayBuffer);
          } catch {
            const safeBuffer = await decodeImageToSupportedPng(imgFile);
            embeddedImage = await pdfDoc.embedPng(safeBuffer);
          }
        } else {
          // Decode WebP, SVG, GIF, BMP cleanly via Canvas
          const safeBuffer = await decodeImageToSupportedPng(imgFile);
          embeddedImage = await pdfDoc.embedPng(safeBuffer);
        }

        const { width, height } = embeddedImage.scale(1);
        const page = pdfDoc.addPage([width, height]);
        page.drawImage(embeddedImage, {
          x: 0,
          y: 0,
          width,
          height,
        });
      }

      const pdfBytes = await pdfDoc.save();
      downloadBlob(new Blob([pdfBytes as any], { type: 'application/pdf' }), 'converted-images.pdf');
      showSuccess(`Converted ${imageFiles.length} image(s) to PDF!`);
    } catch (err: any) {
      console.error(err);
      alert(`Image to PDF Error: ${err.message || 'Ensure all files are valid images.'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadBlob = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);
  };

  const tabs = [
    { id: 'merge' as PdfSubTool, label: 'Merge PDFs', icon: Merge },
    { id: 'split' as PdfSubTool, label: 'Split PDF', icon: Scissors },
    { id: 'rotate' as PdfSubTool, label: 'Rotate Pages', icon: RotateCw },
    { id: 'watermark' as PdfSubTool, label: 'Add Watermark', icon: Stamp },
    { id: 'imgToPdf' as PdfSubTool, label: 'Images to PDF', icon: Images },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-indigo-400" />
            PDF Power Tools
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Merge, split, rotate, watermark, and convert images to PDF completely client-side. Zero server uploads.
          </p>
        </div>

        {successMsg && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold animate-fade-in">
            <CheckCircle2 className="w-4 h-4" />
            {successMsg}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-800/80">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTool === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTool(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white font-semibold shadow-md shadow-indigo-600/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTool === 'merge' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Merge Multiple PDF Files</h3>
              <p className="text-xs text-slate-400">Combine multiple PDF files into one continuous document in any order.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={loadSampleMergePdfs}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Load Sample Pair
              </button>
              <label className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Add PDF Files
                <input
                  type="file"
                  accept="application/pdf"
                  multiple
                  className="hidden"
                  onChange={handleMergeFilesUpload}
                />
              </label>
            </div>
          </div>

          {mergeFiles.length > 0 ? (
            <div className="space-y-3">
              <div className="space-y-2">
                {mergeFiles.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-200"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center font-mono font-bold text-[10px]">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="font-semibold text-white">{item.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{(item.size / 1024).toFixed(1)} KB</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveMergeFile(idx, 'up')}
                        disabled={idx === 0}
                        aria-label={`Move ${item.name} up in merge order`}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => moveMergeFile(idx, 'down')}
                        disabled={idx === mergeFiles.length - 1}
                        aria-label={`Move ${item.name} down in merge order`}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => removeMergeFile(item.id)}
                        aria-label={`Remove ${item.name} from merge list`}
                        className="p-1 rounded hover:bg-rose-500/20 text-rose-400 transition-all ml-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={executeMerge}
                disabled={isProcessing || mergeFiles.length < 2}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 disabled:opacity-50 cursor-pointer"
              >
                <Merge className="w-4 h-4" />
                {isProcessing ? 'Merging PDFs...' : `Merge & Download ${mergeFiles.length} Documents`}
              </button>
            </div>
          ) : (
            <div className="border border-dashed border-slate-800 rounded-xl p-8 text-center text-slate-400 text-xs">
              Upload at least 2 PDF files to merge them into one.
            </div>
          )}
        </div>
      )}

      {activeTool === 'split' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-white">Split PDF & Extract Pages</h3>
            <p className="text-xs text-slate-400">Extract specific pages or page ranges into a brand new standalone PDF.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-dashed border-slate-800 rounded-xl p-6 text-center space-y-3 bg-slate-950/40">
              <FileCheck className="w-8 h-8 text-indigo-400 mx-auto" />
              <div className="text-xs text-slate-300 font-medium">
                {splitFile ? splitFile.name : 'Choose PDF to split'}
              </div>
              {splitTotalPages > 0 && (
                <div className="text-[11px] text-emerald-400 font-mono">
                  Document has {splitTotalPages} total pages
                </div>
              )}
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={async () => {
                    const sample = await createDemoPdf('Sample Split Document');
                    handleSplitUpload(sample);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                >
                  Load Sample PDF
                </button>
                <label className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer">
                  Browse File
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSplitUpload(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="bg-slate-950/40 p-5 rounded-xl border border-slate-800/80 space-y-3">
              <label className="text-xs font-semibold text-slate-300 block">
                Target Page Range
              </label>
              <input
                type="text"
                placeholder="e.g. 1-2, 4"
                value={splitRange}
                onChange={(e) => setSplitRange(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
              />
              <p className="text-[11px] text-slate-400">
                Format: <code>1-3</code> for range, or <code>1, 3, 5</code> for comma-separated pages.
              </p>

              <button
                onClick={executeSplit}
                disabled={!splitFile || isProcessing}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Scissors className="w-4 h-4" />
                {isProcessing ? 'Extracting...' : 'Extract & Download PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'rotate' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-white">Rotate PDF Pages</h3>
            <p className="text-xs text-slate-400">Permanently adjust orientation of PDF pages (90°, 180°, or 270°).</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-dashed border-slate-800 rounded-xl p-6 text-center space-y-3 bg-slate-950/40">
              <RotateCw className="w-8 h-8 text-indigo-400 mx-auto" />
              <div className="text-xs text-slate-300 font-medium">
                {rotateFile ? rotateFile.name : 'Choose PDF to rotate'}
              </div>
              {rotateTotalPages > 0 && (
                <div className="text-[11px] text-emerald-400 font-mono">{rotateTotalPages} pages loaded</div>
              )}
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={async () => {
                    const sample = await createDemoPdf('Sample Landscape Report');
                    handleRotateUpload(sample);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                >
                  Load Sample
                </button>
                <label className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer">
                  Browse File
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleRotateUpload(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="bg-slate-950/40 p-5 rounded-xl border border-slate-800/80 space-y-3">
              <label className="text-xs font-semibold text-slate-300 block">
                Rotation Angle
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[90, 180, 270].map((ang) => (
                  <button
                    key={ang}
                    onClick={() => setRotateAngle(ang)}
                    className={`py-2 rounded-lg text-xs font-mono font-bold transition-all border ${
                      rotateAngle === ang
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    +{ang}°
                  </button>
                ))}
              </div>

              <button
                onClick={executeRotate}
                disabled={!rotateFile || isProcessing}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <RotateCw className="w-4 h-4" />
                {isProcessing ? 'Rotating...' : 'Rotate & Download PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'watermark' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-white">Add Diagonal Watermark Stamp</h3>
            <p className="text-xs text-slate-400">Stamp confidential or custom security watermarks diagonally across all pages.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-dashed border-slate-800 rounded-xl p-6 text-center space-y-3 bg-slate-950/40">
              <Stamp className="w-8 h-8 text-pink-400 mx-auto" />
              <div className="text-xs text-slate-300 font-medium">
                {watermarkFile ? watermarkFile.name : 'Choose PDF to watermark'}
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={async () => {
                    const sample = await createDemoPdf('Contract Document');
                    setWatermarkFile(sample);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                >
                  Load Sample
                </button>
                <label className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer">
                  Browse File
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setWatermarkFile(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="bg-slate-950/40 p-5 rounded-xl border border-slate-800/80 space-y-3 text-xs">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Watermark Text</label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Font Size</span>
                  <span className="font-mono">{watermarkSize}pt</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={72}
                  value={watermarkSize}
                  onChange={(e) => setWatermarkSize(parseInt(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg accent-pink-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Opacity</span>
                  <span className="font-mono">{Math.round(watermarkOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.8}
                  step={0.05}
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg accent-pink-500"
                />
              </div>

              <button
                onClick={executeWatermark}
                disabled={!watermarkFile || isProcessing}
                className="w-full py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Stamp className="w-4 h-4" />
                {isProcessing ? 'Stamping...' : 'Stamp & Download PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'imgToPdf' && (
        <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Convert Images to PDF</h3>
              <p className="text-xs text-slate-400">Bundle PNG and JPEG images into a clean multi-page PDF document.</p>
            </div>
            <label className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Upload Images
              <input
                type="file"
                accept="image/png, image/jpeg"
                multiple
                className="hidden"
                onChange={handleImageFilesUpload}
              />
            </label>
          </div>

          {imageFiles.length > 0 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {imageFiles.map((file, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-center text-xs">
                    <div className="truncate font-medium text-white">{file.name}</div>
                    <div className="text-[10px] text-slate-400">{(file.size / 1024).toFixed(0)} KB</div>
                  </div>
                ))}
              </div>

              <button
                onClick={executeImagesToPdf}
                disabled={isProcessing}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                {isProcessing ? 'Converting...' : `Generate PDF from ${imageFiles.length} Images`}
              </button>
            </div>
          ) : (
            <div className="border border-dashed border-slate-800 rounded-xl p-8 text-center text-slate-400 text-xs">
              Upload one or more PNG/JPEG images to build a PDF document.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
