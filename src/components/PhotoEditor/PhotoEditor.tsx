import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Upload,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Download,
  Image as ImageIcon,
  Check,
  Undo2,
  Redo2,
  RefreshCw,
  Eye,
  Lock,
  Unlock,
  AlertCircle
} from 'lucide-react';
import { ToolBackButton } from '../common/ToolBackButton';

type AspectPreset = 'free' | '1:1' | '4:3' | '3:2' | '16:9' | '9:16';
type ActiveToolTab = 'adjust' | 'crop' | 'resize' | 'filters' | 'border';

interface CropRect {
  x: number; // 0 to 1 relative to image display
  y: number;
  w: number;
  h: number;
}

interface ImageState {
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  brightness: number;
  contrast: number;
  saturation: number;
  exposure: number;
  hueRotate: number;
  blur: number;
  sharpen: boolean;
  filter: string;
  borderWidth: number;
  borderColor: string;
  padding: number;
  targetWidth: number;
  targetHeight: number;
}

const DEFAULT_STATE: ImageState = {
  rotation: 0,
  flipH: false,
  flipV: false,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  exposure: 0,
  hueRotate: 0,
  blur: 0,
  sharpen: false,
  filter: 'none',
  borderWidth: 0,
  borderColor: '#ffffff',
  padding: 0,
  targetWidth: 0,
  targetHeight: 0,
};

export interface PhotoEditorProps {
  onBack?: () => void;
}

export const PhotoEditor: React.FC<PhotoEditorProps> = ({ onBack }) => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('photo.png');
  const [activeTab, setActiveTab] = useState<ActiveToolTab>('adjust');

  // Canvas and Image references
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalImgRef = useRef<HTMLImageElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Original natural dimensions
  const [naturalWidth, setNaturalWidth] = useState<number>(0);
  const [naturalHeight, setNaturalHeight] = useState<number>(0);

  // Current State & Undo/Redo Stacks
  const [state, setState] = useState<ImageState>(DEFAULT_STATE);
  const [history, setHistory] = useState<ImageState[]>([DEFAULT_STATE]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Before/After comparison
  const [showOriginal, setShowOriginal] = useState<boolean>(false);

  // Crop State
  const [isCropping, setIsCropping] = useState<boolean>(false);
  const [cropPreset, setCropPreset] = useState<AspectPreset>('free');
  const [crop, setCrop] = useState<CropRect>({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  const [dragAction, setDragAction] = useState<string | null>(null);
  const dragStartRef = useRef<{ clientX: number; clientY: number; crop: CropRect } | null>(null);

  // Resize State
  const [resizeWidth, setResizeWidth] = useState<number>(0);
  const [resizeHeight, setResizeHeight] = useState<number>(0);
  const [maintainAspect, setMaintainAspect] = useState<boolean>(true);
  const [resizeError, setResizeError] = useState<string | null>(null);

  // Export Settings
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [exportQuality, setExportQuality] = useState<number>(92);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Update state with history tracking
  const pushState = (newState: ImageState) => {
    setState(newState);
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newState);
    if (newHistory.length > 25) newHistory.shift();
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const undo = () => {
    if (historyIndex > 0) {
      const newIdx = historyIndex - 1;
      setHistoryIndex(newIdx);
      setState(history[newIdx]);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const newIdx = historyIndex + 1;
      setHistoryIndex(newIdx);
      setState(history[newIdx]);
    }
  };

  // Image upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (PNG, JPEG, WebP, GIF, BMP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const url = event.target?.result as string;
      const img = new Image();
      img.onload = () => {
        originalImgRef.current = img;
        setNaturalWidth(img.naturalWidth);
        setNaturalHeight(img.naturalHeight);
        setResizeWidth(img.naturalWidth);
        setResizeHeight(img.naturalHeight);

        const initState: ImageState = {
          ...DEFAULT_STATE,
          targetWidth: img.naturalWidth,
          targetHeight: img.naturalHeight,
        };
        setState(initState);
        setHistory([initState]);
        setHistoryIndex(0);
        setImageSrc(url);
        setFileName(file.name);
        setIsCropping(false);
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  // Build CSS filter string
  const getFilterString = useCallback((s: ImageState, isBefore: boolean) => {
    if (isBefore) return 'none';
    const exposureMult = 1 + (s.exposure / 100);
    const bright = (s.brightness * exposureMult);
    let str = `brightness(${bright}%) contrast(${s.contrast}%) saturate(${s.saturation}%) hue-rotate(${s.hueRotate}deg)`;
    if (s.blur > 0) str += ` blur(${s.blur}px)`;

    switch (s.filter) {
      case 'natural': str += ' contrast(105%) saturate(108%) brightness(102%)'; break;
      case 'warm': str += ' sepia(25%) saturate(115%) brightness(104%)'; break;
      case 'cool': str += ' contrast(104%) saturate(95%) hue-rotate(15deg) brightness(102%)'; break;
      case 'vintage': str += ' sepia(45%) contrast(95%) brightness(102%) saturate(85%)'; break;
      case 'bw': case 'grayscale': str += ' grayscale(100%) contrast(115%) brightness(102%)'; break;
      case 'soft': str += ' contrast(90%) brightness(106%) saturate(95%)'; break;
      case 'vivid': str += ' saturate(145%) contrast(112%) brightness(102%)'; break;
      case 'portrait': str += ' contrast(104%) saturate(106%) brightness(104%) sepia(8%)'; break;
      case 'matte': str += ' contrast(88%) brightness(108%) saturate(90%)'; break;
      default: break;
    }
    return str;
  }, []);

  // Render preview canvas (responsive & downscaled for fast slider responsiveness)
  useEffect(() => {
    if (!originalImgRef.current || !canvasRef.current) return;
    const img = originalImgRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const fullW = state.targetWidth || img.naturalWidth;
    const fullH = state.targetHeight || img.naturalHeight;

    const MAX_PREVIEW_EDGE = 1200;
    const previewScale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(fullW, fullH));
    const previewW = Math.round(fullW * previewScale);
    const previewH = Math.round(fullH * previewScale);

    const isSideways = state.rotation % 180 !== 0;
    const pad = Math.round(state.padding * previewScale);
    const border = Math.round(state.borderWidth * previewScale);

    const drawW = (isSideways ? previewH : previewW);
    const drawH = (isSideways ? previewW : previewH);

    canvas.width = drawW + (pad + border) * 2;
    canvas.height = drawH + (pad + border) * 2;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw background padding / border if set
    if (pad > 0 || border > 0) {
      ctx.fillStyle = state.borderColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (pad > 0 && border > 0) {
        ctx.fillStyle = '#090d16';
        ctx.fillRect(border, border, canvas.width - border * 2, canvas.height - border * 2);
      }
    }

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((state.rotation * Math.PI) / 180);
    ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);

    ctx.filter = getFilterString(state, showOriginal);
    ctx.drawImage(img, -previewW / 2, -previewH / 2, previewW, previewH);
    ctx.restore();
  }, [state, showOriginal, getFilterString]);

  // --- CROP INTERACTIONS ---
  const applyPresetToCrop = (preset: AspectPreset) => {
    setCropPreset(preset);
    let newW = 0.8;
    let newH = 0.8;

    if (preset === '1:1') {
      if (naturalWidth > 0 && naturalHeight > 0) {
        const minEdge = Math.min(naturalWidth, naturalHeight);
        const cropPx = minEdge * 0.8;
        newW = cropPx / naturalWidth;
        newH = cropPx / naturalHeight;
      } else {
        newW = 0.8;
        newH = 0.8;
      }
    } else if (preset === '16:9') {
      newW = 0.85;
      newH = Math.min(0.85, newW * (9 / 16) * (naturalWidth / naturalHeight));
    } else if (preset === '9:16') {
      newH = 0.85;
      newW = Math.min(0.85, newH * (9 / 16) * (naturalHeight / naturalWidth));
    } else if (preset === '4:3') {
      newW = 0.8;
      newH = Math.min(0.8, newW * (3 / 4) * (naturalWidth / naturalHeight));
    } else if (preset === '3:2') {
      newW = 0.8;
      newH = Math.min(0.8, newW * (2 / 3) * (naturalWidth / naturalHeight));
    }

    setCrop({
      x: (1 - newW) / 2,
      y: (1 - newH) / 2,
      w: newW,
      h: newH,
    });
  };

  const handleCropMouseDown = (action: string, e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    setDragAction(action);
    dragStartRef.current = { clientX, clientY, crop: { ...crop } };
  };

  useEffect(() => {
    let rafId: number | null = null;

    const handleMove = (e: MouseEvent | TouchEvent) => {
      if (!dragAction || !dragStartRef.current || !containerRef.current) return;
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }

      rafId = requestAnimationFrame(() => {
        if (!dragStartRef.current || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const dx = (clientX - dragStartRef.current.clientX) / rect.width;
        const dy = (clientY - dragStartRef.current.clientY) / rect.height;

        const initial = dragStartRef.current.crop;
        const next = { ...initial };

        if (dragAction === 'move') {
          next.x = Math.max(0, Math.min(1 - initial.w, initial.x + dx));
          next.y = Math.max(0, Math.min(1 - initial.h, initial.y + dy));
        } else {
          // Corners and Edges
          if (dragAction.includes('top')) {
            const maxDy = initial.h - 0.05;
            const clampedDy = Math.max(-initial.y, Math.min(maxDy, dy));
            next.y = initial.y + clampedDy;
            next.h = initial.h - clampedDy;
          }
          if (dragAction.includes('bottom')) {
            next.h = Math.max(0.05, Math.min(1 - initial.y, initial.h + dy));
          }
          if (dragAction.includes('left')) {
            const maxDx = initial.w - 0.05;
            const clampedDx = Math.max(-initial.x, Math.min(maxDx, dx));
            next.x = initial.x + clampedDx;
            next.w = initial.w - clampedDx;
          }
          if (dragAction.includes('right')) {
            next.w = Math.max(0.05, Math.min(1 - initial.x, initial.w + dx));
          }
        }

        setCrop(next);
      });
    };

    const handleUp = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      setDragAction(null);
      dragStartRef.current = null;
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: true });
    window.addEventListener('touchend', handleUp);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, [dragAction]);

  const executeApplyCrop = () => {
    if (!originalImgRef.current) return;
    const img = originalImgRef.current;

    const fullW = state.targetWidth || img.naturalWidth;
    const fullH = state.targetHeight || img.naturalHeight;

    const cropX = Math.round(crop.x * fullW);
    const cropY = Math.round(crop.y * fullH);
    const cropW = Math.max(10, Math.round(crop.w * fullW));
    const cropH = Math.max(10, Math.round(crop.h * fullH));

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = cropW;
    tempCanvas.height = cropH;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    const croppedDataUrl = tempCanvas.toDataURL('image/png');
    const newImg = new Image();
    newImg.onload = () => {
      originalImgRef.current = newImg;
      setNaturalWidth(newImg.naturalWidth);
      setNaturalHeight(newImg.naturalHeight);
      setResizeWidth(newImg.naturalWidth);
      setResizeHeight(newImg.naturalHeight);

      const nextState: ImageState = {
        ...state,
        targetWidth: newImg.naturalWidth,
        targetHeight: newImg.naturalHeight,
      };
      pushState(nextState);
      setIsCropping(false);
      tempCanvas.width = 0;
      tempCanvas.height = 0;
    };
    newImg.src = croppedDataUrl;
  };

  const resetCrop = () => {
    setCrop({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
    setCropPreset('free');
  };

  // --- RESIZE CONTROLS ---
  const handleWidthResizeChange = (w: number) => {
    setResizeWidth(w);
    setResizeError(null);
    if (maintainAspect && naturalWidth > 0) {
      const ratio = naturalHeight / naturalWidth;
      setResizeHeight(Math.round(w * ratio));
    }
  };

  const handleHeightResizeChange = (h: number) => {
    setResizeHeight(h);
    setResizeError(null);
    if (maintainAspect && naturalHeight > 0) {
      const ratio = naturalWidth / naturalHeight;
      setResizeWidth(Math.round(h * ratio));
    }
  };

  const executeApplyResize = () => {
    if (resizeWidth <= 0 || resizeHeight <= 0) {
      setResizeError('Width and height must be positive numbers greater than 0.');
      return;
    }
    if (resizeWidth > 12000 || resizeHeight > 12000) {
      setResizeError('Dimensions exceed maximum limit of 12000px.');
      return;
    }

    const nextState = {
      ...state,
      targetWidth: resizeWidth,
      targetHeight: resizeHeight,
    };
    pushState(nextState);
    setResizeError(null);
  };

  const resetResize = () => {
    if (originalImgRef.current) {
      const nw = originalImgRef.current.naturalWidth;
      const nh = originalImgRef.current.naturalHeight;
      setResizeWidth(nw);
      setResizeHeight(nh);
      const nextState = {
        ...state,
        targetWidth: nw,
        targetHeight: nh,
      };
      pushState(nextState);
    }
  };

  // --- FULL RESOLUTION EXPORT ---
  const handleExport = () => {
    if (!originalImgRef.current) return;
    setIsExporting(true);
    const img = originalImgRef.current;

    const fullW = state.targetWidth || img.naturalWidth;
    const fullH = state.targetHeight || img.naturalHeight;
    const isSideways = state.rotation % 180 !== 0;

    const exportCanvas = document.createElement('canvas');
    const drawW = isSideways ? fullH : fullW;
    const drawH = isSideways ? fullW : fullH;
    const pad = state.padding;
    const border = state.borderWidth;

    exportCanvas.width = drawW + (pad + border) * 2;
    exportCanvas.height = drawH + (pad + border) * 2;

    const ctx = exportCanvas.getContext('2d');
    if (!ctx) {
      setIsExporting(false);
      return;
    }

    if (pad > 0 || border > 0) {
      ctx.fillStyle = state.borderColor;
      ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      if (pad > 0 && border > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(border, border, exportCanvas.width - border * 2, exportCanvas.height - border * 2);
      }
    }

    ctx.save();
    ctx.translate(exportCanvas.width / 2, exportCanvas.height / 2);
    ctx.rotate((state.rotation * Math.PI) / 180);
    ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);

    ctx.filter = getFilterString(state, false);
    ctx.drawImage(img, -fullW / 2, -fullH / 2, fullW, fullH);
    ctx.restore();

    const mime = exportFormat === 'png' ? 'image/png' : exportFormat === 'webp' ? 'image/webp' : 'image/jpeg';
    const quality = exportFormat === 'png' ? undefined : exportQuality / 100;

    const dataUrl = exportCanvas.toDataURL(mime, quality);
    const a = document.createElement('a');
    const base = fileName.replace(/\.[^/.]+$/, '');
    a.download = `${base}-edited.${exportFormat}`;
    a.href = dataUrl;
    a.click();

    exportCanvas.width = 0;
    exportCanvas.height = 0;
    setIsExporting(false);
  };

  const handleResetAll = () => {
    if (originalImgRef.current) {
      const resetState: ImageState = {
        ...DEFAULT_STATE,
        targetWidth: originalImgRef.current.naturalWidth,
        targetHeight: originalImgRef.current.naturalHeight,
      };
      pushState(resetState);
      setResizeWidth(originalImgRef.current.naturalWidth);
      setResizeHeight(originalImgRef.current.naturalHeight);
      setIsCropping(false);
    }
  };

  const filterList = [
    { id: 'none', label: 'Original' },
    { id: 'natural', label: 'Natural' },
    { id: 'warm', label: 'Warm' },
    { id: 'cool', label: 'Cool' },
    { id: 'vintage', label: 'Vintage' },
    { id: 'bw', label: 'Black & White' },
    { id: 'soft', label: 'Soft' },
    { id: 'vivid', label: 'Vivid' },
    { id: 'portrait', label: 'Portrait' },
    { id: 'matte', label: 'Matte' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <ToolBackButton onBack={onBack} />
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Photo Editor
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Crop directly on canvas, resize dimensions, adjust colors, and export high-resolution images.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {imageSrc && (
            <>
              <button
                type="button"
                onClick={undo}
                disabled={historyIndex === 0}
                title="Undo"
                className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-30 cursor-pointer transition-colors shadow-sm"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={redo}
                disabled={historyIndex >= history.length - 1}
                title="Redo"
                className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-30 cursor-pointer transition-colors shadow-sm"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onMouseDown={() => setShowOriginal(true)}
                onMouseUp={() => setShowOriginal(false)}
                onTouchStart={() => setShowOriginal(true)}
                onTouchEnd={() => setShowOriginal(false)}
                title="Hold to see original"
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  showOriginal
                    ? 'bg-amber-100 border-amber-300 text-amber-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Original</span>
                </span>
              </button>

              <button
                type="button"
                onClick={handleResetAll}
                title="Reset all edits"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium transition-colors cursor-pointer shadow-sm"
              >
                Reset
              </button>
            </>
          )}

          <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>{imageSrc ? 'Replace Image' : 'Upload Image'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
        </div>
      </div>

      {imageSrc ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Workspace Preview Canvas */}
          <div className="lg:col-span-8 flex flex-col items-center justify-center bg-slate-50 border border-slate-200 rounded-2xl p-4 min-h-[380px] max-h-[640px] overflow-hidden select-none relative shadow-sm">
            <div
              ref={containerRef}
              className="relative inline-block max-w-full max-h-[580px]"
            >
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-[580px] object-contain block rounded-lg shadow-md border border-slate-200"
              />

              {/* Interactive Direct Crop Overlay */}
              {isCropping && (
                <div
                  className="absolute border-2 border-[#FD1843] bg-[#FD1843]/15 shadow-2xl cursor-move touch-none will-change-transform select-none"
                  onMouseDown={(e) => handleCropMouseDown('move', e)}
                  onTouchStart={(e) => handleCropMouseDown('move', e)}
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.w * 100}%`,
                    height: `${crop.h * 100}%`,
                  }}
                >
                  {/* Grid 3x3 */}
                  <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-40">
                    <div className="border-r border-b border-[#FD1843]/40"></div>
                    <div className="border-r border-b border-[#FD1843]/40"></div>
                    <div className="border-b border-[#FD1843]/40"></div>
                    <div className="border-r border-b border-[#FD1843]/40"></div>
                    <div className="border-r border-b border-[#FD1843]/40"></div>
                    <div className="border-b border-[#FD1843]/40"></div>
                    <div className="border-r border-[#FD1843]/40"></div>
                    <div className="border-r border-[#FD1843]/40"></div>
                    <div></div>
                  </div>

                  {/* Corner Handles */}
                  <div
                    onMouseDown={(e) => handleCropMouseDown('top-left', e)}
                    onTouchStart={(e) => handleCropMouseDown('top-left', e)}
                    className="absolute -top-2 -left-2 w-4 h-4 bg-[#FD1843] border-2 border-white rounded-full cursor-nwse-resize shadow"
                  />
                  <div
                    onMouseDown={(e) => handleCropMouseDown('top-right', e)}
                    onTouchStart={(e) => handleCropMouseDown('top-right', e)}
                    className="absolute -top-2 -right-2 w-4 h-4 bg-[#FD1843] border-2 border-white rounded-full cursor-nesw-resize shadow"
                  />
                  <div
                    onMouseDown={(e) => handleCropMouseDown('bottom-left', e)}
                    onTouchStart={(e) => handleCropMouseDown('bottom-left', e)}
                    className="absolute -bottom-2 -left-2 w-4 h-4 bg-[#FD1843] border-2 border-white rounded-full cursor-nesw-resize shadow"
                  />
                  <div
                    onMouseDown={(e) => handleCropMouseDown('bottom-right', e)}
                    onTouchStart={(e) => handleCropMouseDown('bottom-right', e)}
                    className="absolute -bottom-2 -right-2 w-4 h-4 bg-[#FD1843] border-2 border-white rounded-full cursor-nwse-resize shadow"
                  />

                  {/* Edge Handles */}
                  <div
                    onMouseDown={(e) => handleCropMouseDown('top', e)}
                    onTouchStart={(e) => handleCropMouseDown('top', e)}
                    className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-8 h-2.5 bg-[#FD1843] rounded cursor-ns-resize shadow"
                  />
                  <div
                    onMouseDown={(e) => handleCropMouseDown('bottom', e)}
                    onTouchStart={(e) => handleCropMouseDown('bottom', e)}
                    className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-8 h-2.5 bg-[#FD1843] rounded cursor-ns-resize shadow"
                  />
                  <div
                    onMouseDown={(e) => handleCropMouseDown('left', e)}
                    onTouchStart={(e) => handleCropMouseDown('left', e)}
                    className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-8 bg-[#FD1843] rounded cursor-ew-resize shadow"
                  />
                  <div
                    onMouseDown={(e) => handleCropMouseDown('right', e)}
                    onTouchStart={(e) => handleCropMouseDown('right', e)}
                    className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-8 bg-[#FD1843] rounded cursor-ew-resize shadow"
                  />

                  {/* Preset Badge */}
                  <span className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-[#FD1843] text-white text-[10px] font-mono whitespace-nowrap shadow pointer-events-none">
                    {cropPreset.toUpperCase()} CROP
                  </span>
                </div>
              )}
            </div>

            {/* Quick Dimensions Indicator */}
            <div className="absolute bottom-3 left-4 text-[11px] font-mono text-slate-600 bg-white/95 px-2.5 py-1 rounded-md border border-slate-200 shadow-sm">
              {state.targetWidth || naturalWidth} × {state.targetHeight || naturalHeight} px
            </div>
          </div>

          {/* Right Tools Controls Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            {/* Tool Category Selector */}
            <div className="grid grid-cols-5 gap-1 p-1 bg-white border border-slate-200 rounded-lg text-xs shadow-sm">
              <button
                type="button"
                onClick={() => { setActiveTab('adjust'); setIsCropping(false); }}
                className={`py-1.5 px-2 rounded-md font-medium text-center transition-colors cursor-pointer ${
                  activeTab === 'adjust' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Adjust
              </button>

              <button
                type="button"
                onClick={() => { setActiveTab('crop'); setIsCropping(true); }}
                className={`py-1.5 px-2 rounded-md font-medium text-center transition-colors cursor-pointer ${
                  activeTab === 'crop' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Crop
              </button>

              <button
                type="button"
                onClick={() => { setActiveTab('resize'); setIsCropping(false); }}
                className={`py-1.5 px-2 rounded-md font-medium text-center transition-colors cursor-pointer ${
                  activeTab === 'resize' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Resize
              </button>

              <button
                type="button"
                onClick={() => { setActiveTab('filters'); setIsCropping(false); }}
                className={`py-1.5 px-2 rounded-md font-medium text-center transition-colors cursor-pointer ${
                  activeTab === 'filters' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Filters
              </button>

              <button
                type="button"
                onClick={() => { setActiveTab('border'); setIsCropping(false); }}
                className={`py-1.5 px-2 rounded-md font-medium text-center transition-colors cursor-pointer ${
                  activeTab === 'border' ? 'bg-[#FD1843] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Border
              </button>
            </div>

            {/* TAB CONTENT: ADJUST */}
            {activeTab === 'adjust' && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 text-xs shadow-sm">
                {/* Transform Row */}
                <div className="space-y-1.5">
                  <label className="text-slate-600 font-medium block">Rotate & Flip</label>
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => pushState({ ...state, rotation: (state.rotation + 90) % 360 })}
                      className="h-8 flex items-center justify-center gap-1 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-700 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => pushState({ ...state, rotation: (state.rotation - 90 + 360) % 360 })}
                      className="h-8 flex items-center justify-center gap-1 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-700 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>-90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => pushState({ ...state, flipH: !state.flipH })}
                      className={`h-8 flex items-center justify-center gap-1 rounded-lg border text-xs cursor-pointer ${
                        state.flipH ? 'bg-rose-50 border-[#FD1843] text-[#FD1843]' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <FlipHorizontal className="w-3.5 h-3.5" />
                      <span>Flip H</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => pushState({ ...state, flipV: !state.flipV })}
                      className={`h-8 flex items-center justify-center gap-1 rounded-lg border text-xs cursor-pointer ${
                        state.flipV ? 'bg-rose-50 border-[#FD1843] text-[#FD1843]' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <FlipVertical className="w-3.5 h-3.5" />
                      <span>Flip V</span>
                    </button>
                  </div>
                </div>

                {/* Brightness */}
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Brightness</span>
                    <span className="font-mono">{state.brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={state.brightness}
                    onChange={(e) => setState({ ...state, brightness: Number(e.target.value) })}
                    onMouseUp={() => pushState(state)}
                    onTouchEnd={() => pushState(state)}
                    className="w-full accent-[#FD1843]"
                  />
                </div>

                {/* Contrast */}
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Contrast</span>
                    <span className="font-mono">{state.contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={state.contrast}
                    onChange={(e) => setState({ ...state, contrast: Number(e.target.value) })}
                    onMouseUp={() => pushState(state)}
                    onTouchEnd={() => pushState(state)}
                    className="w-full accent-[#FD1843]"
                  />
                </div>

                {/* Saturation */}
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Saturation</span>
                    <span className="font-mono">{state.saturation}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={state.saturation}
                    onChange={(e) => setState({ ...state, saturation: Number(e.target.value) })}
                    onMouseUp={() => pushState(state)}
                    onTouchEnd={() => pushState(state)}
                    className="w-full accent-[#FD1843]"
                  />
                </div>

                {/* Exposure */}
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Exposure</span>
                    <span className="font-mono">{state.exposure > 0 ? `+${state.exposure}` : state.exposure}</span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    value={state.exposure}
                    onChange={(e) => setState({ ...state, exposure: Number(e.target.value) })}
                    onMouseUp={() => pushState(state)}
                    onTouchEnd={() => pushState(state)}
                    className="w-full accent-[#FD1843]"
                  />
                </div>

                {/* Hue Rotate */}
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Hue Rotation</span>
                    <span className="font-mono">{state.hueRotate}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={state.hueRotate}
                    onChange={(e) => setState({ ...state, hueRotate: Number(e.target.value) })}
                    onMouseUp={() => pushState(state)}
                    onTouchEnd={() => pushState(state)}
                    className="w-full accent-[#FD1843]"
                  />
                </div>

                {/* Blur */}
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Blur (Soft Focus)</span>
                    <span className="font-mono">{state.blur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={state.blur}
                    onChange={(e) => setState({ ...state, blur: Number(e.target.value) })}
                    onMouseUp={() => pushState(state)}
                    onTouchEnd={() => pushState(state)}
                    className="w-full accent-[#FD1843]"
                  />
                </div>
              </div>
            )}

            {/* TAB CONTENT: CROP */}
            {activeTab === 'crop' && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 text-xs shadow-sm">
                <div>
                  <label className="text-slate-600 font-medium block mb-2">Aspect Ratio Presets</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['free', '1:1', '4:3', '3:2', '16:9', '9:16'] as AspectPreset[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => applyPresetToCrop(p)}
                        className={`h-8 rounded-lg border font-medium transition-colors cursor-pointer ${
                          cropPreset === p
                            ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {p.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Drag inside the selection box to position it. Use the corners and edge handles to resize the crop area.
                  </p>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={executeApplyCrop}
                      className="h-9 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white font-medium flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Apply Crop</span>
                    </button>

                    <button
                      type="button"
                      onClick={resetCrop}
                      className="h-9 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reset Box</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: RESIZE */}
            {activeTab === 'resize' && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 text-xs shadow-sm">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div>
                    <label className="text-slate-900 font-semibold block">Custom Dimensions</label>
                    <span className="text-[11px] text-slate-500">
                      Original: {naturalWidth} × {naturalHeight} px
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMaintainAspect(!maintainAspect)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-700 hover:text-slate-900 cursor-pointer shadow-xs"
                  >
                    {maintainAspect ? <Lock className="w-3 h-3 text-[#FD1843]" /> : <Unlock className="w-3 h-3 text-slate-400" />}
                    <span>{maintainAspect ? 'Aspect Ratio Locked' : 'Aspect Ratio Free'}</span>
                  </button>
                </div>

                {/* Width & Height Inputs */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-600 block mb-1 font-medium">Width (px)</label>
                    <input
                      type="number"
                      min={10}
                      max={12000}
                      value={resizeWidth}
                      onChange={(e) => handleWidthResizeChange(parseInt(e.target.value, 10) || 0)}
                      className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-2.5 text-slate-900 font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-slate-600 block mb-1 font-medium">Height (px)</label>
                    <input
                      type="number"
                      min={10}
                      max={12000}
                      value={resizeHeight}
                      onChange={(e) => handleHeightResizeChange(parseInt(e.target.value, 10) || 0)}
                      className="w-full h-9 bg-white border border-slate-200 focus:border-[#FD1843] focus:ring-1 focus:ring-[#FD1843]/30 focus:outline-none rounded-lg px-2.5 text-slate-900 font-mono"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Enter custom width and height dimensions in pixels. When aspect ratio is locked, changing one value updates the other proportionally.
                </p>

                {resizeError && (
                  <div className="flex items-center gap-2 p-2 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-700">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{resizeError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={executeApplyResize}
                    className="h-9 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white font-medium flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Apply Resize</span>
                  </button>

                  <button
                    type="button"
                    onClick={resetResize}
                    className="h-9 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reset Original</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB CONTENT: FILTERS */}
            {activeTab === 'filters' && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs shadow-sm">
                <label className="text-slate-600 font-medium block">Filter Presets</label>
                <div className="grid grid-cols-2 gap-2">
                  {filterList.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => pushState({ ...state, filter: f.id })}
                      className={`h-9 px-3 rounded-lg border font-medium text-left flex items-center justify-between transition-colors cursor-pointer ${
                        state.filter === f.id
                          ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{f.label}</span>
                      {state.filter === f.id && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TAB CONTENT: BORDER */}
            {activeTab === 'border' && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 text-xs shadow-sm">
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Border Width</span>
                    <span className="font-mono">{state.borderWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={state.borderWidth}
                    onChange={(e) => setState({ ...state, borderWidth: Number(e.target.value) })}
                    onMouseUp={() => pushState(state)}
                    onTouchEnd={() => pushState(state)}
                    className="w-full accent-[#FD1843]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Padding (Canvas Border)</span>
                    <span className="font-mono">{state.padding}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={120}
                    value={state.padding}
                    onChange={(e) => setState({ ...state, padding: Number(e.target.value) })}
                    onMouseUp={() => pushState(state)}
                    onTouchEnd={() => pushState(state)}
                    className="w-full accent-[#FD1843]"
                  />
                </div>

                <div>
                  <label className="text-slate-600 block mb-1.5">Border Color</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={state.borderColor}
                      onChange={(e) => pushState({ ...state, borderColor: e.target.value })}
                      className="w-8 h-8 rounded border border-slate-300 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-slate-700 text-[11px] uppercase">{state.borderColor}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Export Section */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs shadow-sm">
              <label className="text-slate-700 font-medium block">Export Settings</label>

              <div className="grid grid-cols-3 gap-2">
                {(['png', 'jpeg', 'webp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setExportFormat(fmt)}
                    className={`h-8 rounded-lg border font-medium uppercase transition-colors cursor-pointer ${
                      exportFormat === fmt
                        ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>

              {exportFormat !== 'png' && (
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Quality</span>
                    <span className="font-mono">{exportQuality}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={exportQuality}
                    onChange={(e) => setExportQuality(Number(e.target.value))}
                    className="w-full accent-[#FD1843]"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={handleExport}
                disabled={isExporting}
                className="w-full h-10 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] disabled:opacity-50 text-white font-medium flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Processed Image</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-14 text-center bg-white border border-dashed border-rose-200 rounded-2xl space-y-3 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-[#FD1843]">
            <ImageIcon className="w-6 h-6 text-[#FD1843]" />
          </div>
          <h3 className="text-sm font-medium text-slate-900">
            Choose an image to start editing.
          </h3>
          <p className="text-xs text-slate-600 max-w-sm leading-relaxed">
            Upload any JPEG, PNG, or WebP photo to crop, resize, adjust colors, or apply professional filters in your browser.
          </p>
          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors mt-2">
            <Upload className="w-3.5 h-3.5" />
            <span>Select Image File</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
        </div>
      )}
    </div>
  );
};
