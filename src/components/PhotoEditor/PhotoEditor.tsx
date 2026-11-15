import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Sliders,
  Sparkles,
  Type,
  Download,
  Image as ImageIcon,
  Maximize2,
  Smile,
  Crop,
  Check,
  Undo
} from 'lucide-react';

export const PhotoEditor: React.FC = () => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('photo.png');

  // Transform states
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Adjustments
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [saturation, setSaturation] = useState<number>(100);
  const [blur, setBlur] = useState<number>(0);
  const [hueRotate, setHueRotate] = useState<number>(0);

  // Filters
  const [activeFilter, setActiveFilter] = useState<string>('none');

  // Text Overlay
  const [overlayText, setOverlayText] = useState<string>('');
  const [textColor, setTextColor] = useState<string>('#ffffff');
  const [textSize, setTextSize] = useState<number>(36);
  const [textPosition, setTextPosition] = useState<'center' | 'bottom' | 'top'>('bottom');

  // Sticker Overlay
  const [sticker, setSticker] = useState<string | null>(null);

  // Interactive Crop Tool states
  const [isCropping, setIsCropping] = useState<boolean>(false);
  const [cropPreset, setCropPreset] = useState<'free' | '1-1' | '16-9' | 'circle'>('free');
  const [cropBox, setCropBox] = useState<{ x: number; y: number; width: number; height: number }>({
    x: 0.1,
    y: 0.1,
    width: 0.8,
    height: 0.8,
  });

  // Export Settings
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [exportQuality, setExportQuality] = useState<number>(92);

  // Image dimensions
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [targetWidth, setTargetWidth] = useState<number>(0);
  const [targetHeight, setTargetHeight] = useState<number>(0);
  const [keepAspect, setKeepAspect] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalImgRef = useRef<HTMLImageElement | null>(null);
  const uncroppedImgRef = useRef<HTMLImageElement | null>(null);

  const loadSampleImage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1200, 800);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.3, '#312e81');
    grad.addColorStop(0.7, '#4338ca');
    grad.addColorStop(1, '#a855f7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 800);

    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      const x = 200 + i * 110;
      const y = 350 + Math.sin(i * 1.2) * 120;
      const rad = 45 + (i % 3) * 20;
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${210 + i * 25}, 85%, 65%, 0.8)`;
      ctx.shadowColor = `hsla(${210 + i * 25}, 90%, 60%, 0.9)`;
      ctx.shadowBlur = 40;
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RagVerse Photo Studio', 600, 260);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '24px -apple-system, sans-serif';
    ctx.fillText('Client-Side High Definition Image Suite', 600, 310);

    const dataUrl = canvas.toDataURL('image/png');
    loadImageFromUrl(dataUrl, 'RagVerse-Sample-Artwork.png');
  };

  const loadImageFromUrl = (url: string, name: string) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      originalImgRef.current = img;
      uncroppedImgRef.current = img;
      setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
      setTargetWidth(img.naturalWidth);
      setTargetHeight(img.naturalHeight);
      setImageSrc(url);
      setFileName(name);
      setIsCropping(false);
      resetAdjustments();
    };
    img.src = url;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          loadImageFromUrl(event.target.result as string, file.name);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const resetAdjustments = () => {
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setBlur(0);
    setHueRotate(0);
    setActiveFilter('none');
    setOverlayText('');
    setSticker(null);
  };

  // Preset aspect ratio selector for Crop
  const setPresetCrop = (preset: 'free' | '1-1' | '16-9' | 'circle') => {
    setCropPreset(preset);
    if (preset === '1-1' || preset === 'circle') {
      const size = 0.7;
      setCropBox({ x: 0.15, y: 0.15, width: size, height: size });
    } else if (preset === '16-9') {
      const w = 0.9;
      const h = Math.min(0.85, w * (9 / 16));
      setCropBox({ x: 0.05, y: (1 - h) / 2, width: w, height: h });
    } else {
      setCropBox({ x: 0.05, y: 0.05, width: 0.9, height: 0.9 });
    }
  };

  // Perform actual image crop extraction at FULL ORIGINAL RESOLUTION
  const applyCrop = () => {
    if (!originalImgRef.current) return;
    const img = originalImgRef.current;

    const fullW = targetWidth || img.naturalWidth;
    const fullH = targetHeight || img.naturalHeight;

    const cropX = Math.round(cropBox.x * fullW);
    const cropY = Math.round(cropBox.y * fullH);
    const cropW = Math.max(10, Math.round(cropBox.width * fullW));
    const cropH = Math.max(10, Math.round(cropBox.height * fullH));

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = cropW;
    tempCanvas.height = cropH;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) return;

    if (cropPreset === 'circle') {
      tempCtx.beginPath();
      const radius = Math.min(cropW, cropH) / 2;
      tempCtx.arc(cropW / 2, cropH / 2, radius, 0, Math.PI * 2);
      tempCtx.clip();
    }

    tempCtx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    const croppedDataUrl = tempCanvas.toDataURL('image/png');
    const croppedImg = new Image();
    croppedImg.onload = () => {
      originalImgRef.current = croppedImg;
      setDimensions({ width: croppedImg.naturalWidth, height: croppedImg.naturalHeight });
      setTargetWidth(croppedImg.naturalWidth);
      setTargetHeight(croppedImg.naturalHeight);
      setIsCropping(false);
      resetAdjustments();
      tempCanvas.width = 0;
      tempCanvas.height = 0;
    };
    croppedImg.src = croppedDataUrl;
  };

  // Restore uncropped original image
  const restoreOriginal = () => {
    if (uncroppedImgRef.current) {
      originalImgRef.current = uncroppedImgRef.current;
      setDimensions({ width: uncroppedImgRef.current.naturalWidth, height: uncroppedImgRef.current.naturalHeight });
      setTargetWidth(uncroppedImgRef.current.naturalWidth);
      setTargetHeight(uncroppedImgRef.current.naturalHeight);
      setIsCropping(false);
      resetAdjustments();
    }
  };

  // Helper to construct SVG filter string
  const getFilterString = () => {
    let filterString = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) hue-rotate(${hueRotate}deg)`;
    if (blur > 0) filterString += ` blur(${blur}px)`;

    if (activeFilter === 'vivid') filterString += ' saturate(160%) contrast(115%)';
    if (activeFilter === 'mono') filterString += ' grayscale(100%)';
    if (activeFilter === 'sepia') filterString += ' sepia(85%)';
    if (activeFilter === 'cyberpunk') filterString += ' hue-rotate(180deg) saturate(180%)';
    if (activeFilter === 'warm') filterString += ' sepia(30%) saturate(120%) brightness(105%)';
    if (activeFilter === 'invert') filterString += ' invert(100%)';
    return filterString;
  };

  // Low-latency Downscaled Preview Canvas with RAF batching
  // Downscales preview to max 1280px edge to eliminate GPU VRAM pressure on 3GB RAM devices while preserving full-resolution export
  useEffect(() => {
    if (!originalImgRef.current || !canvasRef.current) return;
    const img = originalImgRef.current;
    const canvas = canvasRef.current;

    let animFrameId: number;

    const renderPreview = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const fullW = targetWidth || img.naturalWidth;
      const fullH = targetHeight || img.naturalHeight;

      // Downscale preview canvas to max 1280px for buttery smooth slider interactions
      const MAX_PREVIEW_EDGE = 1280;
      const previewScale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(fullW, fullH));

      const previewW = Math.round(fullW * previewScale);
      const previewH = Math.round(fullH * previewScale);

      const isSideways = rotation % 180 !== 0;
      canvas.width = isSideways ? previewH : previewW;
      canvas.height = isSideways ? previewW : previewH;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

      ctx.filter = getFilterString();
      ctx.drawImage(img, -previewW / 2, -previewH / 2, previewW, previewH);
      ctx.restore();

      if (overlayText.trim()) {
        ctx.save();
        const scaledTextSize = Math.max(12, Math.round(textSize * previewScale));
        ctx.font = `bold ${scaledTextSize}px -apple-system, sans-serif`;
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';

        let yPos = canvas.height / 2;
        if (textPosition === 'top') yPos = scaledTextSize * 1.5;
        if (textPosition === 'bottom') yPos = canvas.height - scaledTextSize * 1.2;

        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 8 * previewScale;
        ctx.shadowOffsetX = 2 * previewScale;
        ctx.shadowOffsetY = 2 * previewScale;
        ctx.fillText(overlayText, canvas.width / 2, yPos);
        ctx.restore();
      }

      if (sticker) {
        ctx.save();
        const scaledStickerSize = Math.max(24, Math.round(72 * previewScale));
        ctx.font = `${scaledStickerSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 12 * previewScale;
        ctx.fillText(sticker, canvas.width - (80 * previewScale), 80 * previewScale);
        ctx.restore();
      }
    };

    animFrameId = requestAnimationFrame(renderPreview);
    return () => cancelAnimationFrame(animFrameId);
  }, [
    imageSrc,
    rotation,
    flipH,
    flipV,
    brightness,
    contrast,
    saturation,
    blur,
    hueRotate,
    activeFilter,
    overlayText,
    textColor,
    textSize,
    textPosition,
    sticker,
    targetWidth,
    targetHeight
  ]);

  const handleWidthChange = (val: number) => {
    setTargetWidth(val);
    if (keepAspect && dimensions.width > 0) {
      const ratio = dimensions.height / dimensions.width;
      setTargetHeight(Math.round(val * ratio));
    }
  };

  const handleHeightChange = (val: number) => {
    setTargetHeight(val);
    if (keepAspect && dimensions.height > 0) {
      const ratio = dimensions.width / dimensions.height;
      setTargetWidth(Math.round(val * ratio));
    }
  };

  // Full-Resolution Export: renders offscreen at 100% native quality, independent of downscaled preview
  const downloadImage = () => {
    if (!originalImgRef.current) return;
    const img = originalImgRef.current;

    const fullW = targetWidth || img.naturalWidth;
    const fullH = targetHeight || img.naturalHeight;
    const isSideways = rotation % 180 !== 0;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = isSideways ? fullH : fullW;
    exportCanvas.height = isSideways ? fullW : fullH;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.translate(exportCanvas.width / 2, exportCanvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

    ctx.filter = getFilterString();
    ctx.drawImage(img, -fullW / 2, -fullH / 2, fullW, fullH);
    ctx.restore();

    if (overlayText.trim()) {
      ctx.save();
      ctx.font = `bold ${textSize}px -apple-system, sans-serif`;
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';

      let yPos = exportCanvas.height / 2;
      if (textPosition === 'top') yPos = textSize * 1.5;
      if (textPosition === 'bottom') yPos = exportCanvas.height - textSize * 1.2;

      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;
      ctx.fillText(overlayText, exportCanvas.width / 2, yPos);
      ctx.restore();
    }

    if (sticker) {
      ctx.save();
      ctx.font = '72px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 12;
      ctx.fillText(sticker, exportCanvas.width - 80, 80);
      ctx.restore();
    }

    const mimeType = exportFormat === 'png' ? 'image/png' : exportFormat === 'webp' ? 'image/webp' : 'image/jpeg';
    const quality = exportFormat === 'png' ? undefined : exportQuality / 100;

    const dataUrl = exportCanvas.toDataURL(mimeType, quality);
    const link = document.createElement('a');
    const baseName = fileName.replace(/\.[^/.]+$/, '');
    link.download = `${baseName}-edited.${exportFormat}`;
    link.href = dataUrl;
    link.click();

    // Release offscreen canvas memory immediately
    exportCanvas.width = 0;
    exportCanvas.height = 0;
  };

  const filterOptions = [
    { id: 'none', label: 'Normal' },
    { id: 'vivid', label: 'Vivid' },
    { id: 'mono', label: 'B & W' },
    { id: 'sepia', label: 'Vintage' },
    { id: 'cyberpunk', label: 'Cyberpunk' },
    { id: 'warm', label: 'Warm Glow' },
    { id: 'invert', label: 'Invert' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <ImageIcon className="w-5 h-5 text-indigo-400" />
            Photo Studio & Graphic Editor
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Interactive cropping, rotation, studio filters, typography overlays, and multi-format exports.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={loadSampleImage}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700/80 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Load Sample Artwork
          </button>

          <label className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 cursor-pointer transition-all">
            <Upload className="w-3.5 h-3.5" />
            Upload Photo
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {/* Viewport with interactive crop overlay */}
            <div className="relative bg-slate-950/80 rounded-2xl border border-slate-800/80 p-4 shadow-2xl flex items-center justify-center min-h-[280px] sm:min-h-[460px] max-h-[380px] sm:max-h-[580px] overflow-hidden select-none">
              <div className="relative inline-block max-w-full max-h-[340px] sm:max-h-[520px]">
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[340px] sm:max-h-[520px] object-contain rounded-lg shadow-lg border border-slate-800/60 block"
                />

                {isCropping && (
                  <div
                    className="absolute border-2 border-indigo-400 bg-indigo-500/20 shadow-2xl pointer-events-none transition-all duration-75"
                    style={{
                      left: `${cropBox.x * 100}%`,
                      top: `${cropBox.y * 100}%`,
                      width: `${cropBox.width * 100}%`,
                      height: `${cropBox.height * 100}%`,
                      borderRadius: cropPreset === 'circle' ? '50%' : '4px',
                    }}
                  >
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                      <div className="border-r border-b border-indigo-400/40"></div>
                      <div className="border-r border-b border-indigo-400/40"></div>
                      <div className="border-b border-indigo-400/40"></div>
                      <div className="border-r border-b border-indigo-400/40"></div>
                      <div className="border-r border-b border-indigo-400/40"></div>
                      <div className="border-b border-indigo-400/40"></div>
                      <div className="border-r border-b border-indigo-400/40"></div>
                      <div className="border-r border-b border-indigo-400/40"></div>
                      <div></div>
                    </div>
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-mono whitespace-nowrap shadow">
                      {cropPreset.toUpperCase()} CROP
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions & Crop Toggle */}
            <div className="bg-slate-900/60 p-3 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setIsCropping(!isCropping)}
                  aria-label={isCropping ? 'Exit crop mode' : 'Enter crop mode'}
                  className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isCropping
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  <Crop className="w-3.5 h-3.5 text-indigo-400" />
                  {isCropping ? 'Crop Mode Active' : 'Crop Image'}
                </button>

                <button
                  onClick={() => setRotation((r) => (r - 90) % 360)}
                  title="Rotate Left 90°"
                  aria-label="Rotate image counterclockwise 90 degrees"
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  title="Rotate Right 90°"
                  aria-label="Rotate image clockwise 90 degrees"
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setFlipH(!flipH)}
                  title="Flip Horizontal"
                  aria-label="Flip image horizontally"
                  className={`p-2 rounded-xl transition-all cursor-pointer ${flipH ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'}`}
                >
                  <FlipHorizontal className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setFlipV(!flipV)}
                  title="Flip Vertical"
                  aria-label="Flip image vertically"
                  className={`p-2 rounded-xl transition-all cursor-pointer ${flipV ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'}`}
                >
                  <FlipVertical className="w-4 h-4" />
                </button>
                <button
                  onClick={resetAdjustments}
                  aria-label="Reset all photo adjustments and transforms"
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all text-[11px] cursor-pointer"
                >
                  Reset All
                </button>
              </div>

              <div className="flex items-center flex-wrap gap-2 text-slate-400 font-mono text-[11px]">
                <span>Orig: {dimensions.width}×{dimensions.height}px</span>
                <span>•</span>
                <span>Active: {targetWidth}×{targetHeight}px</span>
                {Math.max(dimensions.width, dimensions.height) > 1280 && (
                  <>
                    <span>•</span>
                    <span className="text-emerald-400 font-sans font-medium flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Preview Accelerated
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Controls Sidebar */}
          <div className="space-y-4 max-h-[750px] overflow-y-auto pr-1">
            {/* Interactive Crop Panel (Highlighted when crop mode active) */}
            {isCropping && (
              <div className="bg-indigo-950/40 p-4 rounded-2xl border border-indigo-500/40 space-y-3 animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                    <Crop className="w-4 h-4 text-indigo-400" />
                    Crop Presets & Bounds
                  </span>
                  <button
                    onClick={() => setIsCropping(false)}
                    className="text-[10px] text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5 text-xs">
                  {[
                    { id: 'free' as const, label: 'Free' },
                    { id: '1-1' as const, label: '1:1' },
                    { id: '16-9' as const, label: '16:9' },
                    { id: 'circle' as const, label: 'Circle' },
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => setPresetCrop(preset.id)}
                      aria-label={`Select ${preset.label} crop preset`}
                      className={`py-1.5 rounded-lg text-center font-medium transition-all border cursor-pointer ${
                        cropPreset === preset.id
                          ? 'bg-indigo-600 text-white border-indigo-500 font-semibold shadow'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Fine Crop Bounding Controls */}
                <div className="space-y-2 text-xs">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                      <span>Crop Width</span>
                      <span className="font-mono">{Math.round(cropBox.width * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={Math.round(cropBox.width * 100)}
                      onChange={(e) => {
                        const w = parseInt(e.target.value) / 100;
                        const h = (cropPreset === '1-1' || cropPreset === 'circle') ? w : (cropPreset === '16-9') ? Math.min(1, w * (9 / 16)) : cropBox.height;
                        const x = Math.min(cropBox.x, 1 - w);
                        const y = Math.min(cropBox.y, 1 - h);
                        setCropBox({ x, y, width: w, height: h });
                      }}
                      className="w-full h-1.5 bg-slate-800 rounded-lg accent-indigo-500"
                    />
                  </div>

                  {cropPreset === 'free' && (
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                        <span>Crop Height</span>
                        <span className="font-mono">{Math.round(cropBox.height * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={Math.round(cropBox.height * 100)}
                        onChange={(e) => {
                          const h = parseInt(e.target.value) / 100;
                          const y = Math.min(cropBox.y, 1 - h);
                          setCropBox({ ...cropBox, y, height: h });
                        }}
                        className="w-full h-1.5 bg-slate-800 rounded-lg accent-indigo-500"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-0.5">X Position</span>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, Math.round((1 - cropBox.width) * 100))}
                        value={Math.round(cropBox.x * 100)}
                        onChange={(e) => setCropBox({ ...cropBox, x: parseInt(e.target.value) / 100 })}
                        className="w-full h-1.5 bg-slate-800 rounded-lg accent-indigo-500"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-0.5">Y Position</span>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, Math.round((1 - cropBox.height) * 100))}
                        value={Math.round(cropBox.y * 100)}
                        onChange={(e) => setCropBox({ ...cropBox, y: parseInt(e.target.value) / 100 })}
                        className="w-full h-1.5 bg-slate-800 rounded-lg accent-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={applyCrop}
                    aria-label="Apply crop area to image"
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow cursor-pointer transition-all"
                  >
                    <Check className="w-4 h-4" /> Apply Crop
                  </button>
                  <button
                    onClick={restoreOriginal}
                    title="Undo All Crops & Restore Original Image"
                    aria-label="Revert all crops and restore original image"
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Undo className="w-3.5 h-3.5" /> Revert
                  </button>
                </div>
              </div>
            )}

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-2.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                Color Presets
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {filterOptions.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setActiveFilter(f.id)}
                    aria-label={`Apply ${f.label} color filter`}
                    className={`py-1.5 px-2 rounded-xl text-xs transition-all border cursor-pointer ${
                      activeFilter === f.id
                        ? 'bg-indigo-600 border-indigo-500 text-white font-semibold shadow-sm'
                        : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  Fine Adjustments
                </label>
                <button
                  onClick={() => {
                    setBrightness(100);
                    setContrast(100);
                    setSaturation(100);
                    setBlur(0);
                    setHueRotate(0);
                    setActiveFilter('none');
                  }}
                  aria-label="Reset fine adjustment sliders"
                  className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  Reset Sliders
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="flex justify-between text-slate-400 mb-1 text-[11px]">
                    <span>Brightness</span>
                    <span className="font-mono">{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={160}
                    value={brightness}
                    onChange={(e) => setBrightness(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1 text-[11px]">
                    <span>Contrast</span>
                    <span className="font-mono">{contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={160}
                    value={contrast}
                    onChange={(e) => setContrast(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1 text-[11px]">
                    <span>Saturation</span>
                    <span className="font-mono">{saturation}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={saturation}
                    onChange={(e) => setSaturation(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1 text-[11px]">
                    <span>Hue Shift</span>
                    <span className="font-mono">{hueRotate}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={hueRotate}
                    onChange={(e) => setHueRotate(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1 text-[11px]">
                    <span>Blur</span>
                    <span className="font-mono">{blur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={15}
                    value={blur}
                    onChange={(e) => setBlur(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-2.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 text-pink-400" />
                Text Overlay & Watermark
              </label>

              <input
                type="text"
                placeholder="Type overlay watermark text..."
                value={overlayText}
                onChange={(e) => setOverlayText(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              />

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Font Size</span>
                  <span className="font-mono">{textSize}px</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={96}
                  value={textSize}
                  onChange={(e) => setTextSize(parseInt(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-pink-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Color</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-[11px] text-slate-400">{textColor}</span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Position</span>
                  <div className="flex rounded-lg overflow-hidden border border-slate-800">
                    {(['top', 'center', 'bottom'] as const).map((pos) => (
                      <button
                        key={pos}
                        onClick={() => setTextPosition(pos)}
                        aria-label={`Position text at ${pos}`}
                        className={`flex-1 py-1 text-[10px] uppercase font-semibold cursor-pointer ${
                          textPosition === pos ? 'bg-indigo-600 text-white' : 'bg-slate-950 text-slate-400'
                        }`}
                      >
                        {pos[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-2">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Smile className="w-3.5 h-3.5 text-amber-400" />
                Sticker Badge
              </label>
              <div className="flex items-center gap-2">
                {['⭐', '🔥', '💎', '🚀', '✨', '❤️'].map((item) => (
                  <button
                    key={item}
                    onClick={() => setSticker(sticker === item ? null : item)}
                    aria-label={`Add sticker badge ${item}`}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg transition-all border cursor-pointer ${
                      sticker === item ? 'bg-indigo-600/30 border-indigo-500 ring-2 ring-indigo-500' : 'bg-slate-950 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-2.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                  Resize Dimensions
                </span>
                <label className="flex items-center gap-1 text-[10px] text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepAspect}
                    onChange={(e) => setKeepAspect(e.target.checked)}
                    className="rounded text-indigo-500 accent-indigo-500"
                  />
                  Lock Ratio
                </label>
              </label>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 mb-1 block">Width (px)</span>
                  <input
                    type="number"
                    value={targetWidth}
                    onChange={(e) => handleWidthChange(parseInt(e.target.value) || 100)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-white font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 mb-1 block">Height (px)</span>
                  <input
                    type="number"
                    value={targetHeight}
                    onChange={(e) => handleHeightChange(parseInt(e.target.value) || 100)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-white font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-3">
              <label className="text-xs font-semibold text-slate-300">Format & Quality</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['png', 'jpeg', 'webp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => setExportFormat(fmt)}
                    className={`py-1.5 rounded-lg text-xs uppercase font-semibold transition-all border cursor-pointer ${
                      exportFormat === fmt
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>

              {exportFormat !== 'png' && (
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Quality</span>
                    <span className="font-mono">{exportQuality}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={exportQuality}
                    onChange={(e) => setExportQuality(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                  />
                </div>
              )}

              <button
                onClick={downloadImage}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold shadow-lg shadow-emerald-900/30 flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Download className="w-4 h-4" />
                Download Processed Image
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-2 border-dashed border-slate-800 rounded-3xl p-12 text-center bg-slate-950/40 hover:bg-slate-900/30 transition-all">
          <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto mb-4">
            <ImageIcon className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">No Image Selected</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
            Upload any JPEG, PNG, or WebP photo or load our studio artwork to experiment with color presets, adjustments, and watermarks.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={loadSampleImage}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              Load Sample Studio Artwork
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
