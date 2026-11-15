import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Play,
  Pause,
  Scissors,
  Camera,
  Volume2,
  VolumeX,
  Download,
  Maximize2,
  RotateCcw,
  Sparkles,
  Film,
  Zap,
  Sliders,
  X
} from 'lucide-react';

export const VideoEditor: React.FC = () => {
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('sample-video.mp4');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);

  // Trim state
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);

  // Adjustments & Filters
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [aspectRatio, setAspectRatio] = useState<string>('16-9');
  const [selectedFilter, setSelectedFilter] = useState<string>('none');
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [saturation, setSaturation] = useState<number>(100);

  // Export status
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportResolution, setExportResolution] = useState<'source' | '1080p' | '720p'>('source');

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

  // Load interactive demo video with real audio tone
  const loadSampleVideo = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stream = canvas.captureStream(30);

    // Synthesize an ambient audio tone in demo video
    let audioCtx: AudioContext | null = null;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const dest = audioCtx.createMediaStreamDestination();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, audioCtx.currentTime); // 440 Hz concert A
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        osc.connect(gain);
        gain.connect(dest);
        osc.start();
        dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      }
    } catch (e) {
      console.warn('Audio tone synthesis bypassed:', e);
    }

    let mimeType = 'video/webm;codecs=vp8,opus';
    if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm';

    const mediaRecorder = new MediaRecorder(stream, { mimeType });
    const chunks: BlobPart[] = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      if (audioCtx) audioCtx.close();
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      setAndCleanupVideoSrc(url);
      setFileName('RagVerse-Demo-Animation.webm');
      setIsPlaying(false);
    };

    mediaRecorder.start();

    let frame = 0;
    const totalFrames = 150; // 5 seconds at 30fps
    const renderFrame = () => {
      if (frame >= totalFrames) {
        mediaRecorder.stop();
        return;
      }

      const t = frame / 30;
      const grad = ctx.createLinearGradient(0, 0, 640, 360);
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(0.5, '#4338ca');
      grad.addColorStop(1, '#ec4899');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 640, 360);

      for (let i = 0; i < 5; i++) {
        const x = 320 + Math.cos(t * 2 + i) * (80 + i * 25);
        const y = 180 + Math.sin(t * 3 + i) * (50 + i * 15);
        ctx.beginPath();
        ctx.arc(x, y, 24 + i * 6, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${(frame * 3 + i * 40) % 360}, 90%, 65%, 0.75)`;
        ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RagVerse Video Studio', 320, 160);

      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`Timestamp: ${t.toFixed(2)}s | Ready to Trim & Edit`, 320, 200);

      frame++;
      setTimeout(renderFrame, 1000 / 30);
    };

    renderFrame();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setAndCleanupVideoSrc(url);
      setFileName(file.name);
      setIsPlaying(false);
      setCurrentTime(0);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      const dur = videoRef.current.duration;
      setDuration(dur);
      setTrimStart(0);
      setTrimEnd(dur);
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      if (currentTime >= trimEnd) {
        videoRef.current.currentTime = trimStart;
      }
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const curr = videoRef.current.currentTime;
      setCurrentTime(curr);
      if (trimEnd > 0 && curr >= trimEnd) {
        videoRef.current.currentTime = trimStart;
        if (!isPlaying) videoRef.current.pause();
      }
    }
  };

  const handleSeek = (newTime: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
      setCurrentTime(newTime);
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
    if (videoRef.current) {
      const nextMute = !isMuted;
      setIsMuted(nextMute);
      videoRef.current.muted = nextMute;
    }
  };

  // Calculates exact aspect-ratio cropping boundaries for export and snapshots
  const getCropDimensions = (rawWidth: number, rawHeight: number, ratioPreset: string) => {
    let targetRatio = 16 / 9;
    if (ratioPreset === '9-16') targetRatio = 9 / 16;
    if (ratioPreset === '1-1') targetRatio = 1 / 1;

    const currentRatio = rawWidth / rawHeight;
    let sx = 0;
    let sy = 0;
    let sWidth = rawWidth;
    let sHeight = rawHeight;

    if (currentRatio > targetRatio) {
      // Wider than target ratio: crop horizontally
      sHeight = rawHeight;
      sWidth = Math.round(rawHeight * targetRatio);
      sx = Math.round((rawWidth - sWidth) / 2);
      sy = 0;
    } else if (currentRatio < targetRatio) {
      // Taller than target ratio: crop vertically
      sWidth = rawWidth;
      sHeight = Math.round(rawWidth / targetRatio);
      sx = 0;
      sy = Math.round((rawHeight - sHeight) / 2);
    }

    return {
      sx,
      sy,
      sWidth,
      sHeight,
      outWidth: sWidth,
      outHeight: sHeight,
    };
  };

  const captureSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const { sx, sy, sWidth, sHeight, outWidth, outHeight } = getCropDimensions(
      video.videoWidth || 640,
      video.videoHeight || 360,
      aspectRatio
    );

    const canvas = document.createElement('canvas');
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.filter = getComputedFilterStyle();
    ctx.drawImage(video, sx, sy, sWidth, sHeight, 0, 0, outWidth, outHeight);

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `snapshot-${aspectRatio}-${Math.floor(currentTime)}s-${fileName}.png`;
    a.click();
  };

  const getComputedFilterStyle = () => {
    let filterString = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
    if (selectedFilter === 'grayscale') filterString += ' grayscale(100%)';
    if (selectedFilter === 'sepia') filterString += ' sepia(90%)';
    if (selectedFilter === 'invert') filterString += ' invert(100%)';
    if (selectedFilter === 'cyberpunk') filterString += ' hue-rotate(180deg) saturate(200%)';
    if (selectedFilter === 'vintage') filterString += ' sepia(50%) contrast(120%) brightness(90%)';
    return filterString;
  };

  // Synchronized Video & Audio Export Engine
  // Combines canvas filtered video stream with Web Audio API media element source to preserve and balance audio tracks while preventing frame skip/desync.
  const exportProcessedVideo = async () => {
    if (!videoSrc) return;
    setIsExporting(true);
    setExportProgress(0);

    // Create an isolated export video element to avoid interfering with playback UI
    const exportVideo = document.createElement('video');
    exportVideo.src = videoSrc;
    exportVideo.crossOrigin = 'anonymous';
    exportVideo.muted = false;
    exportVideo.playbackRate = playbackSpeed;

    await new Promise<void>((resolve) => {
      exportVideo.onloadedmetadata = () => resolve();
      exportVideo.onerror = () => resolve();
    });

    const rawWidth = exportVideo.videoWidth || 640;
    const rawHeight = exportVideo.videoHeight || 360;

    const { sx, sy, sWidth, sHeight, outWidth, outHeight } = getCropDimensions(
      rawWidth,
      rawHeight,
      aspectRatio
    );

    // Adjust export resolution based on user setting to prevent memory crashes on 3GB RAM devices
    let renderWidth = outWidth;
    let renderHeight = outHeight;

    if (exportResolution === '720p') {
      const maxEdge = 1280;
      if (Math.max(renderWidth, renderHeight) > maxEdge) {
        const scale = maxEdge / Math.max(renderWidth, renderHeight);
        renderWidth = Math.round(renderWidth * scale);
        renderHeight = Math.round(renderHeight * scale);
      }
    } else if (exportResolution === '1080p') {
      const maxEdge = 1920;
      if (Math.max(renderWidth, renderHeight) > maxEdge) {
        const scale = maxEdge / Math.max(renderWidth, renderHeight);
        renderWidth = Math.round(renderWidth * scale);
        renderHeight = Math.round(renderHeight * scale);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = renderWidth;
    canvas.height = renderHeight;
    const ctx = canvas.getContext('2d')!;

    const stream = canvas.captureStream(30);

    // Audio capture via Web Audio API
    let audioCtx: AudioContext | null = null;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass && !isMuted && volume > 0) {
        audioCtx = new AudioContextClass();
        const audioSource = audioCtx.createMediaElementSource(exportVideo);
        const gainNode = audioCtx.createGain();
        gainNode.gain.value = volume;
        const audioDestination = audioCtx.createMediaStreamDestination();

        audioSource.connect(gainNode);
        gainNode.connect(audioDestination);

        // Add synthesized/routed audio track to export stream
        audioDestination.stream.getAudioTracks().forEach((track) => {
          stream.addTrack(track);
        });
      }
    } catch (audioErr) {
      console.warn('Audio node connection bypassed (proceeding with video):', audioErr);
    }

    let mimeType = 'video/webm;codecs=vp8,opus';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      mimeType = 'video/webm';
    }
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      mimeType = 'video/mp4';
    }

    const mediaRecorder = new MediaRecorder(stream, { mimeType });
    const chunks: BlobPart[] = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    let exportUrl: string | null = null;

    mediaRecorder.onstop = () => {
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      exportVideo.pause();
      exportVideo.src = '';
      exportVideo.remove();

      const blob = new Blob(chunks, { type: mimeType });
      exportUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = exportUrl;
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      a.download = `edited-${fileName.replace(/\.[^/.]+$/, '')}.${ext}`;
      a.click();

      setIsExporting(false);
      setExportProgress(100);

      // Clean up export blob URL after download triggered
      setTimeout(() => {
        if (exportUrl) URL.revokeObjectURL(exportUrl);
      }, 2000);
    };

    const targetEnd = trimEnd || exportVideo.duration;
    const totalDuration = Math.max(0.1, targetEnd - trimStart);

    let isCancelled = false;
    cancelExportRef.current = () => {
      isCancelled = true;
      try {
        if (mediaRecorder.state !== 'inactive') {
          mediaRecorder.onstop = null;
          mediaRecorder.stop();
        }
      } catch (e) {}
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      exportVideo.pause();
      exportVideo.src = '';
      exportVideo.remove();
      canvas.width = 0;
      canvas.height = 0;
      setIsExporting(false);
      setExportProgress(0);
    };

    exportVideo.currentTime = trimStart;

    // Wait for video to seek cleanly to trimStart before starting recording
    await new Promise<void>((resolve) => {
      exportVideo.onseeked = () => resolve();
    });

    mediaRecorder.start(100);
    await exportVideo.play();

    // Synchronous frame-by-frame rendering loop driven by requestVideoFrameCallback or requestAnimationFrame
    const processFrame = () => {
      if (isCancelled || exportVideo.currentTime >= targetEnd || exportVideo.ended) {
        if (mediaRecorder.state === 'recording') {
          mediaRecorder.stop();
        }
        exportVideo.pause();
        return;
      }

      ctx.filter = getComputedFilterStyle();
      ctx.drawImage(exportVideo, sx, sy, sWidth, sHeight, 0, 0, renderWidth, renderHeight);

      const elapsed = exportVideo.currentTime - trimStart;
      setExportProgress(Math.min(99, Math.round((elapsed / totalDuration) * 100)));

      if ('requestVideoFrameCallback' in exportVideo) {
        (exportVideo as any).requestVideoFrameCallback(processFrame);
      } else {
        requestAnimationFrame(processFrame);
      }
    };

    processFrame();
  };

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    const ms = Math.floor((time % 1) * 10);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms}`;
  };

  const filters = [
    { id: 'none', label: 'Original' },
    { id: 'grayscale', label: 'B & W' },
    { id: 'sepia', label: 'Sepia' },
    { id: 'cyberpunk', label: 'Cyberpunk' },
    { id: 'vintage', label: 'Vintage' },
    { id: 'invert', label: 'Invert' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Film className="w-5 h-5 text-indigo-400" />
            Video Studio & Trimmer
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Cut, trim, speed up, apply live color filters, and capture high-res snapshots without server uploads.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={loadSampleVideo}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700/80 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Load Demo Clip
          </button>

          <label className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 cursor-pointer transition-all">
            <Upload className="w-3.5 h-3.5" />
            Upload Video
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
        </div>
      </div>

      {videoSrc ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="relative bg-black rounded-2xl overflow-hidden border border-slate-800 shadow-2xl flex items-center justify-center min-h-[380px] max-h-[500px]">
              <div
                className={`w-full flex items-center justify-center transition-all ${
                  aspectRatio === '9-16' ? 'max-w-[280px]' : aspectRatio === '1-1' ? 'max-w-[420px]' : 'w-full'
                }`}
              >
                <video
                  ref={videoRef}
                  src={videoSrc}
                  onLoadedMetadata={handleLoadedMetadata}
                  onTimeUpdate={handleTimeUpdate}
                  onEnded={() => setIsPlaying(false)}
                  style={{ filter: getComputedFilterStyle() }}
                  className="w-full h-auto max-h-[480px] object-contain rounded-lg"
                  playsInline
                />
              </div>

              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between px-4 py-2 rounded-xl bg-slate-950/80 backdrop-blur-md border border-slate-800/80 text-white text-xs">
                <div className="flex items-center gap-3">
                  <button
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pause video' : 'Play video'}
                    className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-all cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
                  </button>
                  <span className="font-mono text-slate-300">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={captureSnapshot}
                    title="Take Snapshot (PNG)"
                    aria-label="Capture high-resolution video frame snapshot as PNG"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-all cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-pink-400" />
                    <span>Snapshot</span>
                  </button>

                  <button
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute video audio' : 'Mute video audio'}
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 transition-all cursor-pointer"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1 font-semibold text-indigo-300">
                  <Scissors className="w-3.5 h-3.5" /> Interactive Trim Range
                </span>
                <span className="font-mono">
                  Clip Length: <strong className="text-white">{(Math.max(0, trimEnd - trimStart)).toFixed(2)}s</strong>
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.01}
                value={currentTime}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">Start Cut (In)</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setTrimStart(currentTime)}
                      aria-label="Set trim start to current playback position"
                      className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/30 cursor-pointer"
                    >
                      Set Current
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={trimEnd}
                      step={0.1}
                      value={trimStart.toFixed(1)}
                      onChange={(e) => setTrimStart(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-right font-mono text-white"
                    />
                    <span className="text-xs text-slate-400">s</span>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">End Cut (Out)</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setTrimEnd(currentTime)}
                      aria-label="Set trim end to current playback position"
                      className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/30 cursor-pointer"
                    >
                      Set Current
                    </button>
                    <input
                      type="number"
                      min={trimStart}
                      max={duration}
                      step={0.1}
                      value={trimEnd.toFixed(1)}
                      onChange={(e) => setTrimEnd(Math.min(duration, parseFloat(e.target.value) || duration))}
                      className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-right font-mono text-white"
                    />
                    <span className="text-xs text-slate-400">s</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-2.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Maximize2 className="w-3.5 h-3.5 text-indigo-400" />
                Aspect Ratio Frame
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '16-9', label: '16:9', desc: 'YouTube' },
                  { id: '9-16', label: '9:16', desc: 'Shorts/TikTok' },
                  { id: '1-1', label: '1:1', desc: 'Square' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setAspectRatio(item.id)}
                    aria-label={`Select ${item.label} aspect ratio frame for ${item.desc}`}
                    className={`p-2 rounded-xl text-center text-xs transition-all border cursor-pointer ${
                      aspectRatio === item.id
                        ? 'bg-indigo-600/30 border-indigo-500 text-white font-semibold'
                        : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div>{item.label}</div>
                    <div className="text-[9px] text-slate-400">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    Speed Control
                  </span>
                  <span className="font-mono text-indigo-400 text-xs">{playbackSpeed}x</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((spd) => (
                    <button
                      key={spd}
                      onClick={() => handleSpeedChange(spd)}
                      aria-label={`Set video speed to ${spd}x`}
                      className={`flex-1 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                        playbackSpeed === spd
                          ? 'bg-indigo-600 text-white font-bold'
                          : 'bg-slate-950/60 text-slate-400 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80">
                <div className="flex justify-between text-slate-400 mb-1 text-[11px]">
                  <span>Audio Volume</span>
                  <span className="font-mono">{Math.round(volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                />
              </div>
            </div>

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-2.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                Color Presets
              </label>
              <div className="grid grid-cols-3 gap-2">
                {filters.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFilter(f.id)}
                    className={`py-1.5 px-2 rounded-xl text-xs transition-all border cursor-pointer ${
                      selectedFilter === f.id
                        ? 'bg-purple-600/30 border-purple-500 text-white font-semibold'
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
                  Fine Color Sliders
                </label>
                <button
                  onClick={() => {
                    setBrightness(100);
                    setContrast(100);
                    setSaturation(100);
                    setSelectedFilter('none');
                  }}
                  aria-label="Reset color sliders and active filter"
                  className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" /> Reset
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <div className="flex justify-between text-slate-400 mb-1 text-[11px]">
                    <span>Brightness</span>
                    <span className="font-mono">{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={150}
                    value={brightness}
                    onChange={(e) => setBrightness(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1 text-[11px]">
                    <span>Contrast</span>
                    <span className="font-mono">{contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={150}
                    value={contrast}
                    onChange={(e) => setContrast(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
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
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Export Quality</span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {exportResolution === '720p' ? 'Fast / Mobile (720p)' : exportResolution === '1080p' ? 'Full HD (1080p)' : 'Native Resolution'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {[
                    { id: 'source' as const, label: 'Native' },
                    { id: '1080p' as const, label: '1080p' },
                    { id: '720p' as const, label: '720p Fast' },
                  ].map((res) => (
                    <button
                      key={res.id}
                      onClick={() => setExportResolution(res.id)}
                      disabled={isExporting}
                      aria-label={`Select ${res.label} export resolution`}
                      className={`py-1.5 rounded-lg text-center font-medium transition-all border cursor-pointer ${
                        exportResolution === res.id
                          ? 'bg-indigo-600 border-indigo-500 text-white font-semibold shadow'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {res.label}
                    </button>
                  ))}
                </div>
              </div>

              {isExporting ? (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-emerald-400 font-semibold animate-pulse">
                      Rendering Video ({exportProgress}%)...
                    </span>
                    <button
                      onClick={() => cancelExportRef.current?.()}
                      aria-label="Cancel ongoing video export"
                      className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold text-xs border border-rose-500/30 flex items-center gap-1 cursor-pointer transition-all"
                    >
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full transition-all duration-150"
                      style={{ width: `${exportProgress}%` }}
                    ></div>
                  </div>
                </div>
              ) : (
                <button
                  onClick={exportProcessedVideo}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/30 transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Render & Download Clip
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="border-2 border-dashed border-slate-800 rounded-3xl p-12 text-center bg-slate-950/40 hover:bg-slate-900/30 transition-all">
          <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto mb-4">
            <Film className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">No Video Loaded Yet</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
            Upload any local video file (MP4, WebM, MOV) or load our generated demo video to begin editing immediately.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={loadSampleVideo}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              Load Interactive Demo Video
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
