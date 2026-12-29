import { forwardRef, useImperativeHandle, useRef, useState, useEffect, useCallback } from 'react';

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const VideoPlayer = forwardRef(function VideoPlayer(
  { src, onTimeUpdate, onSeek, onError, markers = [], currentTime, onMarkerClick },
  ref
) {
  const videoRef = useRef(null);
  const progressRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoError, setVideoError] = useState(null);
  const hideTimeoutRef = useRef(null);

  const internalTime = videoRef.current?.currentTime ?? currentTime ?? 0;
  const displayTime = currentTime ?? internalTime;

  const seekTo = useCallback((seconds) => {
    const v = videoRef.current;
    if (v) {
      v.currentTime = seconds;
      onSeek?.(seconds);
    }
  }, [onSeek]);

  useImperativeHandle(ref, () => ({ seekTo }), [seekTo]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = volume;
  }, [volume]);

  const handleTimeUpdate = () => {
    const t = videoRef.current?.currentTime ?? 0;
    onTimeUpdate?.(t);
  };

  const handleProgress = () => {
    const v = videoRef.current;
    if (!v || !v.buffered.length) return;
    const end = v.buffered.end(v.buffered.length - 1);
    setBuffered(end);
  };

  const handleLoadedMetadata = () => {
    setDuration(videoRef.current?.duration ?? 0);
  };

  const handlePlay = () => setPlaying(true);
  const handlePause = () => setPlaying(false);

  const handleError = () => {
    const v = videoRef.current;
    const code = v?.error?.code;
    const messages = {
      1: 'Video loading was aborted.',
      2: 'A network error occurred while loading the video.',
      3: 'The video could not be decoded.',
      4: 'The video format is not supported or the source is unavailable.',
    };
    const msg = messages[code] || 'Failed to load video.';
    setVideoError(msg);
    onError?.(msg, code);
  };

  useEffect(() => {
    setVideoError(null);
  }, [src]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play();
    else v.pause();
  };

  const getSeekFromEvent = useCallback((e) => {
    const bar = progressRef.current;
    if (!bar || !duration) return null;
    const rect = bar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    return pct * duration;
  }, [duration]);

  const handleProgressClick = (e) => {
    const sec = getSeekFromEvent(e);
    if (sec != null) seekTo(sec);
  };

  const [isDragging, setIsDragging] = useState(false);
  const dragTimeRef = useRef(null);
  const seekRafRef = useRef(null);

  const handleProgressMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    const sec = getSeekFromEvent(e);
    if (sec != null) {
      dragTimeRef.current = sec;
      seekTo(sec);
    }
  };

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e) => {
      const sec = getSeekFromEvent(e);
      if (sec != null) {
        dragTimeRef.current = sec;
        onTimeUpdate?.(sec);
        if (!seekRafRef.current) {
          seekRafRef.current = requestAnimationFrame(() => {
            seekRafRef.current = null;
          });
        }
      }
    };
    const onUp = () => {
      setIsDragging(false);
      if (seekRafRef.current) {
        cancelAnimationFrame(seekRafRef.current);
        seekRafRef.current = null;
      }
      const finalTime = dragTimeRef.current;
      if (finalTime != null) seekTo(finalTime);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (seekRafRef.current) {
        cancelAnimationFrame(seekRafRef.current);
        seekRafRef.current = null;
      }
    };
  }, [isDragging, getSeekFromEvent, seekTo, onTimeUpdate]);

  const handleMouseMove = () => {
    setShowControls(true);
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    hideTimeoutRef.current = setTimeout(() => setShowControls(false), 3000);
  };

  const handleMouseLeave = () => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    hideTimeoutRef.current = setTimeout(() => setShowControls(false), 3000);
  };

  const toggleFullscreen = () => {
    const container = videoRef.current?.parentElement;
    if (!container) return;
    if (!document.fullscreenElement) {
      container.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, []);

  const progressPct = duration > 0 ? (displayTime / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0;

  return (
    <div
      className="relative w-full h-full bg-black rounded-xl overflow-hidden group"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <video
        ref={videoRef}
        src={src}
        className="w-full h-full object-contain"
        preload="auto"
        playsInline
        onTimeUpdate={handleTimeUpdate}
        onProgress={handleProgress}
        onLoadedMetadata={handleLoadedMetadata}
        onPlay={handlePlay}
        onPause={handlePause}
        onError={handleError}
        onClick={togglePlay}
      />

      {videoError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
          <div className="text-center p-6 max-w-md">
            <svg className="w-12 h-12 text-red-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <p className="text-red-300 text-sm mb-3">{videoError}</p>
            <button
              type="button"
              onClick={() => {
                setVideoError(null);
                const v = videoRef.current;
                if (v) {
                  v.load();
                }
              }}
              className="px-4 py-2 text-sm rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Overlay controls */}
      <div
        className={`absolute inset-0 flex flex-col justify-end transition-opacity duration-300 ${
          showControls ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="bg-gradient-to-t from-black/80 to-transparent p-3 pt-12">
          {/* Progress bar with markers */}
          <div
            ref={progressRef}
            className="relative h-2 bg-slate-700 rounded-full cursor-pointer mb-2 group/progress"
            onClick={handleProgressClick}
            onMouseDown={handleProgressMouseDown}
          >
            {/* Buffered */}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-slate-600"
              style={{ width: `${bufferedPct}%` }}
            />
            {/* Played */}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-indigo-500"
              style={{ width: `${progressPct}%` }}
            />
            {/* Comment markers */}
            {markers.map((marker) => {
              const { id, seconds, index = 0, totalAtSecond = 1, authorName, color } = marker;
              const pct = duration > 0 ? (seconds / duration) * 100 : 0;
              const offset = totalAtSecond > 1 ? (index - ((totalAtSecond - 1) / 2)) * 9 : 0;
              return (
                <button
                  key={id ?? `${seconds}-${index}`}
                  type="button"
                  className="absolute top-1/2 w-2.5 h-2.5 rounded-full border border-slate-950 shadow-sm transition-transform hover:scale-150 focus:outline-none focus:ring-2 focus:ring-white/70"
                  style={{
                    left: `calc(${pct}% + ${offset}px)`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: color ?? '#f59e0b',
                  }}
                  title={`${authorName ? `${authorName} comment` : 'Comment'} at ${formatTime(seconds)}`}
                  aria-label={`${authorName ? `${authorName} comment` : 'Comment'} at ${formatTime(seconds)}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMarkerClick?.(marker);
                  }}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-700/80"
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? (
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7L8 5z" />
                </svg>
              )}
            </button>
            <span className="text-sm text-slate-300 tabular-nums">{formatTime(displayTime)}</span>
            <span className="text-sm text-slate-400 tabular-nums">/ {formatTime(duration)}</span>
            <div className="flex-1" />
            <div className="flex items-center gap-1">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
              </svg>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-20 h-1.5 accent-indigo-500 bg-slate-600 rounded-full appearance-none cursor-pointer"
              />
            </div>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-700/80"
              aria-label="Fullscreen"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1v4m0 0h-4m4 0l-5-5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export default VideoPlayer;
