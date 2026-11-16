import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Play,
  Pause,
  Scissors,
  Volume2,
  VolumeX,
  Download,
  RotateCw,
  Film,
  X,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { ToolBackButton } from '../common/ToolBackButton';

export interface VideoEditorProps {
  onBack?: () => void;
}

export const VideoEditor: React.FC<VideoEditorProps> = ({ onBack }) => {
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('video.mp4');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);

  // Trim state
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);

  // Adjustments & Transforms
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [aspectRatio, setAspectRatio] = useState<string>('9-16'); // Default to 9:16 for Reels/Shorts
  const [rotation, setRotation] = useState<number>(0);
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [saturation, setSaturation] = useState<number>(100);

  // Export status
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoBlobUrlRef = useRef<string | null>(null);
  const cancelExportRef = useRef<(() => void) | null>(null);

  // Object URL cleanup on unmount
  useEffect(() => {
    return () => {
      if (videoBlobUrlRef.current && videoBlobUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(videoBlobUrlRef.current);
      }
      if (cancelExportRef.current) {
        cancelExportRef.current();
      }
    };
  }, []);

  const setAndCleanupVideoSrc = (newUrl: string) => {
    if (videoBlobUrlRef.current && videoBlobUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(videoBlobUrlRef.current);
    }
    videoBlobUrlRef.current = newUrl;
    setVideoSrc(newUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      setErrorMessage('Please select a valid video file (MP4, WebM, MOV).');
      return;
    }

    setErrorMessage(null);
    const url = URL.createObjectURL(file);
    setFileName(file.name);
    setAndCleanupVideoSrc(url);
    setIsPlaying(false);
    setCurrentTime(0);
    setTrimStart(0);
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      const dur = videoRef.current.duration;
      setDuration(dur);
      setTrimEnd(dur);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const curr = videoRef.current.currentTime;
      setCurrentTime(curr);
      if (curr >= trimEnd) {
        videoRef.current.currentTime = trimStart;
        if (!isPlaying) {
          videoRef.current.pause();
        }
      }
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      if (videoRef.current.currentTime < trimStart || videoRef.current.currentTime >= trimEnd) {
        videoRef.current.currentTime = trimStart;
      }
      videoRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(err => {
        console.error('Play failed:', err);
      });
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const handleVolumeChange = (vol: number) => {
    setVolume(vol);
    setIsMuted(vol === 0);
    if (videoRef.current) {
      videoRef.current.volume = vol;
      videoRef.current.muted = vol === 0;
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    videoRef.current.muted = nextMuted;
  };

  const rotateVideo = () => {
    setRotation(prev => (prev + 90) % 360);
  };

  // Helper for filter style
  const getFilterStyle = () => {
    return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
  };

  // Actual Aspect Ratio Export with Cropping & Audio
  const exportVideo = async () => {
    if (!videoRef.current || !videoSrc) return;
    setIsExporting(true);
    setExportProgress(0);
    setErrorMessage(null);

    const video = videoRef.current;
    const origWidth = video.videoWidth || 640;
    const origHeight = video.videoHeight || 360;

    // Calculate crop dimensions for aspect ratio
    let targetAspect = 9 / 16;
    if (aspectRatio === '16-9') targetAspect = 16 / 9;
    if (aspectRatio === '1-1') targetAspect = 1;
    if (aspectRatio === '4-5') targetAspect = 4 / 5;
    if (aspectRatio === '4-3') targetAspect = 4 / 3;

    let cropW = origWidth;
    let cropH = origHeight;
    const currentAspect = origWidth / origHeight;

    if (currentAspect > targetAspect) {
      cropW = Math.round(origHeight * targetAspect);
    } else {
      cropH = Math.round(origWidth / targetAspect);
    }
    const cropX = Math.round((origWidth - cropW) / 2);
    const cropY = Math.round((origHeight - cropH) / 2);

    const canvas = document.createElement('canvas');
    const isSideways = rotation % 180 !== 0;
    canvas.width = isSideways ? cropH : cropW;
    canvas.height = isSideways ? cropW : cropH;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      setIsExporting(false);
      setErrorMessage('Could not initialize canvas context for export.');
      return;
    }

    try {
      const stream = canvas.captureStream(30);

      // Preserve audio stream if supported
      try {
        const audioStream = (video as any).captureStream ? (video as any).captureStream() : null;
        if (audioStream) {
          audioStream.getAudioTracks().forEach((track: MediaStreamTrack) => stream.addTrack(track));
        }
      } catch (e) {
        console.warn('Audio capture bypassed:', e);
      }

      let mimeType = 'video/webm;codecs=vp9';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm';
      }

      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3000000 });
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      let isCancelled = false;
      cancelExportRef.current = () => {
        isCancelled = true;
        if (recorder.state !== 'inactive') recorder.stop();
        video.pause();
        setIsExporting(false);
        setExportProgress(0);
      };

      recorder.onstop = () => {
        if (isCancelled) return;
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const base = fileName.replace(/\.[^/.]+$/, '');
        a.download = `${base}-reels.webm`;
        a.href = url;
        a.click();
        URL.revokeObjectURL(url);
        setIsExporting(false);
        setExportProgress(100);
      };

      recorder.start();

      video.currentTime = trimStart;
      video.playbackRate = playbackSpeed;
      await video.play();

      const totalTrimDuration = Math.max(0.1, trimEnd - trimStart);

      const renderFrame = () => {
        if (isCancelled) return;

        if (video.currentTime >= trimEnd || video.paused || video.ended) {
          recorder.stop();
          video.pause();
          return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.filter = getFilterStyle();

        ctx.drawImage(
          video,
          cropX,
          cropY,
          cropW,
          cropH,
          -cropW / 2,
          -cropH / 2,
          cropW,
          cropH
        );
        ctx.restore();

        const progress = Math.min(99, Math.round(((video.currentTime - trimStart) / totalTrimDuration) * 100));
        setExportProgress(progress);

        requestAnimationFrame(renderFrame);
      };

      renderFrame();
    } catch (err: any) {
      console.error('Export error:', err);
      setIsExporting(false);
      setErrorMessage(err.message || 'Failed to export video.');
    }
  };

  const handleCancelExport = () => {
    if (cancelExportRef.current) {
      cancelExportRef.current();
    }
  };

  const handleCloseVideo = () => {
    setAndCleanupVideoSrc('');
    setFileName('');
    setDuration(0);
    setCurrentTime(0);
    setTrimStart(0);
    setTrimEnd(0);
    setIsPlaying(false);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    const ms = Math.floor((secs % 1) * 10);
    return `${m}:${s < 10 ? '0' : ''}${s}.${ms}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <ToolBackButton onBack={onBack} />
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Video Editor
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Create vertical Reels and Shorts (9:16), trim start/end points, rotate, adjust speed, and export locally.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {videoSrc && (
            <button
              type="button"
              onClick={handleCloseVideo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs text-slate-700 hover:text-slate-900 transition-colors cursor-pointer shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Close Video</span>
            </button>
          )}

          <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>{videoSrc ? 'Replace Video' : 'Upload Video'}</span>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {videoSrc ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Video Viewport */}
          <div className="lg:col-span-8 flex flex-col items-center justify-center bg-slate-50 border border-slate-200 rounded-2xl p-4 min-h-[380px] max-h-[600px] overflow-hidden relative shadow-sm">
            <div
              className={`relative overflow-hidden rounded-lg shadow-md border border-slate-300 flex items-center justify-center bg-black ${
                aspectRatio === '9-16' ? 'aspect-[9/16] max-h-[520px]' :
                aspectRatio === '4-5' ? 'aspect-[4/5] max-h-[500px]' :
                aspectRatio === '1-1' ? 'aspect-square max-h-[480px]' :
                aspectRatio === '4-3' ? 'aspect-[4/3] max-h-[480px]' :
                'aspect-video max-h-[480px]'
              }`}
            >
              <video
                ref={videoRef}
                src={videoSrc}
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => setIsPlaying(false)}
                className="w-full h-full object-cover"
                style={{
                  filter: getFilterStyle(),
                  transform: `rotate(${rotation}deg)`
                }}
              />

              {/* Play Overlay Button */}
              <button
                type="button"
                onClick={togglePlay}
                className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-slate-900/70 hover:bg-slate-900/90 border border-white/30 flex items-center justify-center text-white backdrop-blur-sm transition-all cursor-pointer shadow-lg"
              >
                {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-1" />}
              </button>
            </div>

            {/* Time Indicator */}
            <div className="absolute bottom-3 left-4 text-[11px] font-mono text-slate-700 bg-white/95 px-2.5 py-1 rounded-md border border-slate-200 shadow-sm">
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>
          </div>

          {/* Right Editing Controls */}
          <div className="lg:col-span-4 space-y-4">
            {/* Reels / Shorts Aspect Ratio Presets */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 text-xs shadow-sm">
              <label className="text-slate-700 font-medium block">Aspect Ratio (Format)</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { id: '16-9', label: '16:9 Landscape' },
                  { id: '9-16', label: '9:16 Reels/Shorts' },
                  { id: '1-1', label: '1:1 Square' },
                  { id: '4-5', label: '4:5 Portrait' },
                  { id: '4-3', label: '4:3 Standard' }
                ].map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAspectRatio(a.id)}
                    className={`h-9 px-1 rounded-lg border font-medium text-[11px] text-center transition-colors cursor-pointer ${
                      aspectRatio === a.id
                        ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Trimming Controls */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs shadow-sm">
              <div className="flex items-center justify-between">
                <label className="text-slate-700 font-medium flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-[#FD1843]" />
                  <span>Trim Video Clips</span>
                </label>
                <span className="font-mono text-slate-500">
                  {formatTime(trimStart)} - {formatTime(trimEnd)}
                </span>
              </div>

              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                    <span>Start Point</span>
                    <span className="font-mono text-slate-700 font-medium">{formatTime(trimStart)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={duration || 10}
                    step={0.1}
                    value={trimStart}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val < trimEnd) {
                        setTrimStart(val);
                        if (videoRef.current) videoRef.current.currentTime = val;
                      }
                    }}
                    className="w-full accent-[#FD1843]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                    <span>End Point</span>
                    <span className="font-mono text-slate-700 font-medium">{formatTime(trimEnd)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={duration || 10}
                    step={0.1}
                    value={trimEnd}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val > trimStart) {
                        setTrimEnd(val);
                      }
                    }}
                    className="w-full accent-[#FD1843]"
                  />
                </div>
              </div>
            </div>

            {/* Playback Speed & Audio */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs shadow-sm">
              <div>
                <label className="text-slate-700 font-medium block mb-1.5">Playback Speed</label>
                <div className="grid grid-cols-6 gap-1.5">
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleSpeedChange(s)}
                      className={`h-7 rounded border font-mono text-[11px] cursor-pointer ${
                        playbackSpeed === s
                          ? 'bg-[#FD1843] border-[#FD1843] text-white shadow-sm'
                          : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={rotateVideo}
                  className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 hover:text-slate-900 flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotate ({rotation}°)</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 hover:text-slate-900 cursor-pointer shadow-sm"
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-500" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    className="w-20 accent-[#FD1843]"
                  />
                </div>
              </div>
            </div>

            {/* Visual Adjustments */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs shadow-sm">
              <label className="text-slate-700 font-medium block">Visual Adjustments</label>

              <div className="space-y-2">
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Brightness</span>
                  <span className="font-mono text-slate-700 font-medium">{brightness}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full accent-[#FD1843]"
                />

                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Contrast</span>
                  <span className="font-mono text-slate-700 font-medium">{contrast}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-[#FD1843]"
                />

                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Saturation</span>
                  <span className="font-mono text-slate-700 font-medium">{saturation}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={200}
                  value={saturation}
                  onChange={(e) => setSaturation(Number(e.target.value))}
                  className="w-full accent-[#FD1843]"
                />
              </div>
            </div>

            {/* Export Section */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs shadow-sm">
              {isExporting ? (
                <div className="space-y-2">
                  <div className="flex justify-between text-slate-700">
                    <span>Exporting Reels Video...</span>
                    <span className="font-mono font-medium">{exportProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                    <div
                      className="h-full bg-[#FD1843] transition-all duration-150"
                      style={{ width: `${exportProgress}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelExport}
                    className="w-full h-8 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel Export</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={exportVideo}
                  className="w-full h-10 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white font-medium flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Export Cropped Video</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-14 text-center bg-white border border-dashed border-rose-200 rounded-2xl space-y-3 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-[#FD1843]">
            <Film className="w-6 h-6 text-[#FD1843]" />
          </div>
          <h3 className="text-sm font-medium text-slate-900">
            Upload a video to get started.
          </h3>
          <p className="text-xs text-slate-600 max-w-sm leading-relaxed">
            Trim clips, crop to 9:16 vertical Reels, adjust playback speed, and apply visual filters directly in your browser.
          </p>
          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FD1843] hover:bg-[#e00d36] text-white text-xs font-semibold cursor-pointer shadow-sm transition-colors mt-2">
            <Upload className="w-3.5 h-3.5" />
            <span>Select Video File</span>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
        </div>
      )}
    </div>
  );
};
