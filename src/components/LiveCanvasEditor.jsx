'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { logger } from '@/lib/logger';
import { 
  UploadCloud, 
  RotateCcw, 
  Download, 
  Maximize2,
  Trash2,
  Share2,
  Move
} from 'lucide-react';
import { Button } from '@/components/ui/button';

// Shared canvas draw helpers
function drawPhoto(ctx, photo, panX, panY, zoom) {
  ctx.save();
  ctx.translate(540 + panX, 540 + panY);
  ctx.scale(zoom, zoom);
  ctx.drawImage(photo, -photo.width / 2, -photo.height / 2);
  ctx.restore();
}

function drawWatermark(ctx) {
  ctx.save();
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('myStory', 972, 972);
  ctx.restore();
}

function canShareFiles() {
  try {
    if (typeof navigator === 'undefined' || !navigator.share || !navigator.canShare) return false;
    const dummy = new File([''], 'test.jpg', { type: 'image/jpeg' });
    return navigator.canShare({ files: [dummy] });
  } catch {
    return false;
  }
}

function canvasToJpegBlob(canvas, quality = 0.92) {
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
}

export default function LiveCanvasEditor({ frameUrl, campaignTitle, onDownloadSuccess }) {
  const [photo, setPhoto] = useState(null); // Loaded HTMLImageElement
  
  // Transform Coordinates
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  
  const [isDragging, setIsDragging] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const canvasRef = useRef(null);
  const frameImgRef = useRef(null); // Reference to pre-loaded static frame PNG image
  
  // High-performance React Ref Coordinate Pointer to prevent state-based asynchronous panning lag
  const dragStartRef = useRef({ x: 0, y: 0 });
  const [loadedUrl, setLoadedUrl] = useState(null);
  const frameLoaded = !!frameUrl && loadedUrl === frameUrl;
  const cachedBlobRef = useRef(null);
  const fallbackRef = useRef(null);

  // Read upload and instantiate image object
  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    logger.debug('CanvasEditor', 'Loading participant photo:', file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Calculate an initial responsive fitting scale
        const targetSize = 1080;
        const minRatio = targetSize / Math.min(img.width, img.height);
        
        setPhoto(img);
        setZoom(minRatio); // Fits photo nicely inside 1080x1080 square
        setPanX(0);
        setPanY(0);
        logger.info('CanvasEditor', 'Participant image loaded', { width: img.width, height: img.height, fitScale: minRatio });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Re-draw preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !photo) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 1080, 1080);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1080, 1080);
    drawPhoto(ctx, photo, panX, panY, zoom);

  }, [photo, zoom, panX, panY]);

  // Touch and Mouse Interactions using Synchronous Ref coordinates
  const handleDragStart = (clientX, clientY) => {
    if (!photo) return;
    setIsDragging(true);
    dragStartRef.current = { x: clientX, y: clientY };
  };

  const handleDragMove = (clientX, clientY) => {
    if (!isDragging || !photo) return;

    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;

    const canvas = canvasRef.current;
    if (!canvas) return;

    // Calculate dynamic canvas screen-to-logical scale ratio on-demand
    const rect = canvas.getBoundingClientRect();
    const scale = 1080 / rect.width;

    // Scale display screen offset movements by the logical coordinates ratio
    setPanX(prev => prev + dx * scale);
    setPanY(prev => prev + dy * scale);
    
    dragStartRef.current = { x: clientX, y: clientY };
  };

  const handleDragEnd = () => {
    setIsDragging(false);
  };

  // Reset transforms
  const handleReset = () => {
    if (!photo) return;
    const targetSize = 1080;
    const minRatio = targetSize / Math.min(photo.width, photo.height);
    setZoom(minRatio);
    setPanX(0);
    setPanY(0);
    logger.debug('CanvasEditor', 'Transforms reset');
  };

  const renderCompositeCanvas = useCallback(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1080, 1080);
    drawPhoto(ctx, photo, panX, panY, zoom);
    ctx.drawImage(frameImgRef.current, 0, 0, 1080, 1080);
    drawWatermark(ctx);
    return canvas;
  }, [photo, panX, panY, zoom]);

  useEffect(() => {
    if (!photo || !frameLoaded || !canShareFiles()) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const blob = await canvasToJpegBlob(renderCompositeCanvas());
        if (active && blob) cachedBlobRef.current = { blob, renderCompositeCanvas, frameUrl };
      } catch (error) {
        logger.error('CanvasEditor', 'JPEG preparation failed', error);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
      cachedBlobRef.current = null;
    };
  }, [photo, frameLoaded, frameUrl, renderCompositeCanvas]);

  const filename = `${campaignTitle.toLowerCase().replace(/[^a-z0-9]/g, '_')}_mystory.jpg`;

  const handleShare = async () => {
    if (!canShareFiles()) return fallbackRef.current.showModal();
    try {
      const cache = cachedBlobRef.current;
      let blob = cache?.renderCompositeCanvas === renderCompositeCanvas && cache.frameUrl === frameUrl
        ? cache.blob : null;
      // A tap during the debounce still needs to share within Safari's user gesture.
      if (!blob) {
        const encoded = renderCompositeCanvas().toDataURL('image/jpeg', 0.92).split(',')[1];
        blob = new Blob([Uint8Array.from(atob(encoded), char => char.charCodeAt(0))], { type: 'image/jpeg' });
      }
      const file = new File([blob], filename, { type: 'image/jpeg' });
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name !== 'AbortError') fallbackRef.current?.showModal();
      return;
    }
    onDownloadSuccess?.();
  };

  const handleDownload = async () => {
    if (!photo || !frameLoaded) return;
    setDownloading(true);
    try {
      const blob = await canvasToJpegBlob(renderCompositeCanvas());
      const link = document.createElement('a');
      link.download = filename;
      link.href = URL.createObjectURL(blob);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      onDownloadSuccess?.();
    } catch (err) {
      logger.error('CanvasEditor', 'Export failed', err);
      alert('Download failed. Please try a different browser or frame.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="canvas-compositor flex flex-col items-center gap-4 w-full max-w-[500px]">
      
      {/* Editor Main Canvas Frame wrapper */}
      <div 
        className="relative touch-none w-full aspect-square overflow-hidden rounded-2xl ring-1 ring-slate-200 bg-white shadow-xl shadow-slate-900/10 select-none"
        style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
        onContextMenu={(e) => e.preventDefault()}
        onMouseDown={(e) => handleDragStart(e.clientX, e.clientY)}
        onMouseMove={(e) => handleDragMove(e.clientX, e.clientY)}
        onMouseUp={handleDragEnd}
        onMouseLeave={handleDragEnd}
        onTouchStart={(e) => handleDragStart(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={(e) => handleDragMove(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={handleDragEnd}
        onTouchCancel={handleDragEnd}
      >
        {/* Underneath Interactive Canvas (1080x1080 logical size, styled responsive aspect-square) */}
        <canvas 
          ref={canvasRef} 
          width={1080} 
          height={1080}
          className="absolute inset-0 w-full h-full z-10 cursor-move select-none outline-none"
          style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
          onContextMenu={(e) => e.preventDefault()}
        />

        {/* DOM-floating PNG Frame overlay (Fast, smooth, doesn't reload canvas on drag events!) */}
        {frameUrl && (
          <img 
            ref={frameImgRef}
            key={frameUrl}
            onLoad={() => setLoadedUrl(frameUrl)}
            src={frameUrl} 
            crossOrigin="anonymous" 
            className="absolute inset-0 w-full h-full z-20 pointer-events-none" 
            alt=""
            onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
            draggable="false"
          />
        )}

        {/* Keep the preview watermark above opaque parts of the frame, as in the JPEG. */}
        {photo && (
          <svg aria-hidden="true" viewBox="0 0 1080 1080" className="absolute inset-0 z-20 pointer-events-none">
            <text x="972" y="972" textAnchor="end" dominantBaseline="text-after-edge"
              style={{ font: 'bold 28px system-ui, sans-serif', fill: 'rgba(255,255,255,0.7)', textShadow: '2px 2px 6px rgba(0,0,0,0.6)' }}>
              myStory
            </text>
          </svg>
        )}

        {/* Empty state: Photo Input Uploader */}
        {!photo && (
          <div className="absolute inset-0 z-30 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <input 
              type="file" 
              accept="image/*" 
              onChange={handlePhotoUpload} 
              id="participant-photo-upload" 
              className="hidden"
            />
            <label htmlFor="participant-photo-upload" className="group flex flex-col items-center gap-4 cursor-pointer w-full h-full justify-center rounded-xl border border-dashed border-slate-300 hover:border-purple-400 hover:bg-purple-50/40 transition-colors">
              <div className="w-14 h-14 rounded-2xl bg-purple-100 ring-1 ring-inset ring-purple-200 flex items-center justify-center text-purple-600 group-hover:scale-105 transition-transform">
                <UploadCloud className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-base font-semibold text-slate-900">Choose Your Photo</h3>
                <p className="text-sm text-slate-500 max-w-[260px] leading-relaxed">Select a photo from your library or take a selfie to place in the frame.</p>
              </div>
              <span className="btn-premium inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm">
                <UploadCloud className="w-4 h-4" />
                Upload photo
              </span>
            </label>
          </div>
        )}

        {/* Dynamic Drag Prompt helper overlay */}
        {photo && (
          <div className="absolute top-3 left-3 z-30 pointer-events-none bg-white/90 backdrop-blur px-2.5 h-7 rounded-full ring-1 ring-slate-200 shadow-sm flex items-center gap-1.5 text-xxs text-slate-700 font-medium">
            <Move className="w-3.5 h-3.5 text-purple-600" />
            <span>Drag photo to align</span>
          </div>
        )}
      </div>

      {/* Editor Controls sliders & actions */}
      {photo && (
        <div className="w-full flex flex-col gap-4 glass-panel p-4 sm:p-5 rounded-2xl animate-slide-up">
          {/* Zoom Slider */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm font-medium text-slate-700">
              <span className="flex items-center gap-2">
                <Maximize2 className="w-4 h-4 text-purple-600" />
                Zoom
              </span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">{(zoom * 100).toFixed(0)}%</span>
            </div>
            
            <div className="flex gap-3 items-center">
              <input 
                type="range" 
                min="0.2" 
                max="4" 
                step="0.01" 
                value={zoom} 
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="flex-1 h-1.5 cursor-pointer"
                aria-label="Zoom"
              />
              
              {/* Reset Transforms */}
              <Button 
                onClick={handleReset}
                title="Reset Zoom & Pan"
                aria-label="Reset zoom and pan"
                variant="secondary"
                size="icon-sm"
              >
                <RotateCcw className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Photo actions */}
          <div className="flex flex-wrap gap-2 pt-4 border-t border-slate-200">
            {/* Delete photo */}
            <Button 
              onClick={() => setPhoto(null)}
              variant="danger"
              size="icon-lg"
              title="Delete Photo"
              aria-label="Remove photo"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
            
            {/* Download Button */}
            <Button 
              onClick={handleDownload}
              disabled={downloading || !frameLoaded}
              size="lg"
              className="flex-1 !px-2 !text-sm"
            >
              {downloading ? (
                <>
                  <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin"></span>
                  <span>Generating JPEG...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download<span className="sr-only"> Branded Image</span></span>
                </>
              )}
            </Button>
            <Button onClick={handleShare} disabled={!frameLoaded} variant="secondary" className="h-12 flex-1 !px-2">
              <Share2 className="w-4 h-4" /> Share
            </Button>
            <dialog ref={fallbackRef} aria-label="Save and share" className="m-auto rounded-2xl bg-white border border-slate-200 p-6 text-slate-900 shadow-2xl w-[90%] max-w-sm backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm">
              <Button className="w-full" onClick={() => { fallbackRef.current.close(); handleDownload(); }}>
                <Download className="w-4 h-4" /> Save Image
              </Button>
              <p className="my-4 text-sm text-slate-600">Your browser doesn&apos;t support direct app sharing. Save the image above to post on Instagram, WhatsApp, or Facebook.</p>
              <Button variant="secondary" className="w-full" onClick={() => fallbackRef.current.close()}>Close</Button>
            </dialog>
          </div>
        </div>
      )}

    </div>
  );
}
