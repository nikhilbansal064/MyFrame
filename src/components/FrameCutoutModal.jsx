'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';

const defaults = {
  shape: 'circle', cx: 540, cy: 540, rx: 320, ry: 320,
  lockAspect: true, cornerRadius: 24, feather: 4,
};

function drawWindow(canvas, mask, image, settings) {
  const { shape, cx, cy, rx, ry, cornerRadius, feather } = settings;
  const ctx = mask.getContext('2d');
  ctx.clearRect(0, 0, 1080, 1080);
  ctx.save();
  // Only the shadow lands on the mask, including in WebKit without canvas filters.
  const offset = feather ? 2000 : 0;
  if (feather) {
    ctx.shadowColor = '#000';
    ctx.shadowBlur = feather;
    ctx.shadowOffsetX = offset;
    ctx.shadowOffsetY = 0;
  }
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.ellipse(cx - offset, cy, rx, ry, 0, 0, Math.PI * 2);
  } else {
    ctx.roundRect(cx - offset - rx, cy - ry, rx * 2, ry * 2, Math.min(rx, ry, cornerRadius));
  }
  ctx.fill();
  ctx.restore();

  const out = canvas.getContext('2d');
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  out.clearRect(0, 0, 1080, 1080);
  out.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
    side, side, 0, 0, 1080, 1080);
  out.globalCompositeOperation = 'destination-out';
  out.drawImage(mask, 0, 0);
  out.globalCompositeOperation = 'source-over';
}

const clamp = n => Math.max(0, Math.min(1080, Math.round(n)));

export default function FrameCutoutModal({ image, settings = defaults, onCancel, onApply }) {
  const [windowSettings, setWindowSettings] = useState(settings);
  const { shape, cx, cy, rx, ry, lockAspect, cornerRadius, feather } = windowSettings;
  const [saving, setSaving] = useState(false);
  const dialog = useRef(null);
  const canvas = useRef(null);
  const mask = useRef(null);
  const drag = useRef(null);
  const update = patch => setWindowSettings(prev => ({ ...prev, ...patch }));

  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    return () => modal.close();
  }, []);

  useEffect(() => {
    drawWindow(canvas.current, mask.current, image, windowSettings);
  }, [image, windowSettings]);

  function startDrag(event) {
    const scale = 1080 / event.currentTarget.getBoundingClientRect().width;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, scale, cx, cy };
  }

  function move(event) {
    const start = drag.current;
    if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    update({
      cx: clamp(start.cx + (event.clientX - start.x) * start.scale),
      cy: clamp(start.cy + (event.clientY - start.y) * start.scale),
    });
  }

  async function apply() {
    setSaving(true);
    try {
      const blob = await new Promise(resolve => canvas.current.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG export failed');
      await onApply(blob, windowSettings);
    } catch {
      alert('Could not save the photo window. Please try another image.');
      setSaving(false);
    }
  }

  function slider(label, value, max, change, min = 0) {
    return (
      <label className="grid gap-1">
        <span className="flex justify-between text-slate-700 font-medium">{label}<span className="text-slate-500 font-mono">{value} px</span></span>
        <input type="range" aria-label={label} min={min} max={max} value={value}
          className="w-full accent-purple-600" onChange={event => change(event.target.valueAsNumber)} />
      </label>
    );
  }

  return (
    <dialog ref={dialog} aria-label="Edit Photo Window"
      onKeyDown={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); if (!saving) onCancel(); }}
      className="m-auto w-[94vw] max-w-3xl max-h-[94dvh] overflow-auto rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 text-slate-900 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm">
      <h2 className="text-lg font-semibold mb-3">Edit Photo Window</h2>
      <div className="grid gap-5 sm:grid-cols-[1.4fr_1fr] items-center">
        <div className="relative aspect-square w-full max-w-[40dvh] sm:max-w-none mx-auto overflow-hidden rounded-xl bg-[conic-gradient(#ddd_25%,#fff_0_50%,#ddd_0_75%,#fff_0)] [background-size:24px_24px]">
          <svg aria-hidden="true" viewBox="0 0 1080 1080" className="absolute inset-0 fill-purple-900/25">
            <g transform={`translate(${cx} ${cy}) scale(${Math.min(rx, ry) / 320})`}>
              <circle cy="-85" r="120" />
              <ellipse cy="270" rx="250" ry="190" />
            </g>
          </svg>
          <canvas hidden ref={mask} width="1080" height="1080" />
          <canvas ref={canvas} width="1080" height="1080" tabIndex={0} aria-label="Drag or use arrow keys to move the photo window"
            className="relative w-full touch-none cursor-move" onPointerDown={startDrag} onPointerMove={move}
            onLostPointerCapture={() => { drag.current = null; }}
            onKeyDown={event => {
              const delta = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0] }[event.key];
              if (!delta) return;
              event.preventDefault();
              update({ cx: clamp(cx + delta[0]), cy: clamp(cy + delta[1]) });
            }} />
        </div>
        <fieldset disabled={saving} className="grid gap-3 text-sm min-w-0">
          <p className="text-slate-600">Drag the window to position your photo.</p>
          <div className="flex gap-2">
            {['circle', 'box'].map(option => (
              <Button type="button" key={option} aria-pressed={shape === option}
                className="flex-1 capitalize" variant={shape === option ? 'accent' : 'secondary'}
                onClick={() => update({ shape: option })}>{option}</Button>
            ))}
          </div>
          <label className="flex gap-2 items-center">
            <input type="checkbox" checked={lockAspect}
              onChange={() => update({ lockAspect: !lockAspect, ry: lockAspect ? ry : rx })} />
            Lock aspect ratio
          </label>
          {slider(lockAspect ? 'Size' : 'Width', rx * 2, 1080, v => update({ rx: v / 2, ry: lockAspect ? v / 2 : ry }), 2)}
          {!lockAspect && slider('Height', ry * 2, 1080, v => update({ ry: v / 2 }), 2)}
          {shape === 'box' && slider('Corner radius', cornerRadius, 200, v => update({ cornerRadius: v }))}
          {slider('Edge softness', feather, 40, v => update({ feather: v }))}
          <div className="flex gap-2 mt-2">
            <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
            <Button type="button" className="flex-1" onClick={apply}>{saving ? 'Saving…' : 'Apply Window'}</Button>
          </div>
        </fieldset>
      </div>
    </dialog>
  );
}
