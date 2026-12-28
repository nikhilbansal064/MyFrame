'use client';

import { useState } from 'react';
import FrameCutoutModal from './FrameCutoutModal';
import { Button } from './ui/button';
import { UploadCloud, FileImage, Image as ImageIcon, Globe, Lock } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { inputStyles } from '@/components/ui/input';

// Shared form building blocks for CampaignCreator and CampaignEditor

export function Field({ label, htmlFor, hint, extra, children }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Label htmlFor={htmlFor}>{label}</Label>
        {extra}
      </div>
      {children}
      {hint && <p className="text-xs text-slate-500 leading-relaxed">{hint}</p>}
    </div>
  );
}

function hasTransparentPixels(image) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, 128, 128);
  const { data } = ctx.getImageData(0, 0, 128, 128);
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) return true;
  }
  return false;
}

function readPreview(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function FrameDropzone({ inputId, framePreview, frameFile, onFile, onBusyChange, existingLabel }) {
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState(null);
  const [original, setOriginal] = useState(null);

  async function handleFileChange(file) {
    if (loading || draft) return;
    if (file && !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      return alert('Choose a PNG, JPG or WebP image.');
    }
    onBusyChange(true);
    setLoading(true);
    try {
      const src = file ? await readPreview(file) : framePreview;
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.src = src;
      await image.decode();
      if (file && hasTransparentPixels(image)) {
        setOriginal(null);
        onFile(file, src);
      } else {
        setDraft({ image });
      }
    } catch {
      alert('Unable to read this frame. Please upload another image.');
    } finally {
      setLoading(false);
      onBusyChange(false);
    }
  }

  async function applyWindow(blob, settings) {
    const preview = await readPreview(blob);
    onFile(new File([blob], 'frame-cutout.png', { type: 'image/png' }), preview);
    // Re-edit the source so moving a window doesn't leave its previous hole.
    setOriginal({ image: draft.image, settings });
    setDraft(null);
  }

  return (
    <div
      onDragOver={event => { event.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={event => {
        event.preventDefault();
        setDragOver(false);
        if (event.dataTransfer.files.length) handleFileChange(event.dataTransfer.files[0]);
      }}
      className={`rounded-2xl border border-dashed transition-colors ${
        dragOver
          ? 'border-purple-500 bg-purple-50'
          : 'border-slate-300 hover:border-purple-400 bg-slate-50/70 hover:bg-purple-50/40'
      }`}
    >
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp" disabled={loading}
        onChange={event => {
          const file = event.target.files[0];
          event.target.value = '';
          if (file) handleFileChange(file);
        }}
        className="hidden"
        id={inputId}
      />

      <label htmlFor={inputId} className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 p-5 cursor-pointer text-center sm:text-left">
        {framePreview ? (
          <div className="w-24 h-24 shrink-0 rounded-xl overflow-hidden ring-1 ring-slate-200 bg-white bg-[conic-gradient(#e2e8f0_25%,#ffffff_0_50%,#e2e8f0_0_75%,#ffffff_0)] [background-size:16px_16px] flex items-center justify-center p-1.5">
            <img
              src={framePreview}
              alt=""
              className="max-h-full max-w-full object-contain pointer-events-none"
              onError={(e) => { e.currentTarget.src = '/favicon.ico'; }}
            />
          </div>
        ) : (
          <div className="w-12 h-12 shrink-0 rounded-xl bg-purple-100 ring-1 ring-inset ring-purple-200 flex items-center justify-center text-purple-600">
            <UploadCloud className="w-5 h-5" />
          </div>
        )}

        <div className="flex flex-col gap-1 min-w-0">
          {frameFile ? (
            <span className="flex items-center justify-center sm:justify-start gap-2 text-sm font-medium text-slate-900 min-w-0">
              <FileImage className="w-4 h-4 shrink-0 text-purple-600" />
              <span className="truncate">{frameFile.name}</span>
              <span className="text-xs text-slate-500 font-mono shrink-0">{(frameFile.size / 1024).toFixed(0)} KB</span>
            </span>
          ) : framePreview && existingLabel ? (
            <span className="flex items-center justify-center sm:justify-start gap-2 text-sm font-medium text-slate-900">
              <ImageIcon className="w-4 h-4 text-purple-600" />
              {existingLabel}
            </span>
          ) : (
            <span className="text-sm font-medium text-slate-900">Click or drag & drop a frame</span>
          )}
          <span className="text-xs text-slate-500 leading-relaxed">
            {loading ? 'Reading frame…' : framePreview ? 'Click or drop a new image to replace it.' : 'Upload a transparent PNG with a photo window — or upload any image and mark a circle/box to create one.'}
          </span>
        </div>
      </label>
      {framePreview && (
        <Button type="button" variant="secondary" className="mx-5 mb-4" disabled={loading}
          onClick={() => original ? setDraft(original) : handleFileChange()}>
          Edit Photo Window
        </Button>
      )}
      {draft && <FrameCutoutModal {...draft} onCancel={() => setDraft(null)} onApply={applyWindow} />}
    </div>
  );
}

export function DateRangeFields({ startDate, endDate, onStartChange, onEndChange }) {
  const dateInput = `${inputStyles} h-11 font-mono text-[13px] cursor-pointer`;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field label="Go-Live Time" htmlFor="campaign-start">
        <input
          id="campaign-start"
          type="datetime-local"
          required
          value={startDate}
          onChange={(e) => onStartChange(e.target.value)}
          className={dateInput}
        />
      </Field>
      <Field label="Expiry Time" htmlFor="campaign-end">
        <input
          id="campaign-end"
          type="datetime-local"
          required
          value={endDate}
          onChange={(e) => onEndChange(e.target.value)}
          className={dateInput}
        />
      </Field>
    </div>
  );
}

export function VisibilityToggle({ isPublic, onToggle, publicHint, privateHint }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex gap-3 min-w-0">
        <span className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center ${isPublic ? 'bg-purple-100 text-purple-600' : 'bg-slate-200/70 text-slate-500'}`}>
          {isPublic ? <Globe className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        </span>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-sm font-medium text-slate-900">
            {isPublic ? 'Publicly Listed' : 'Private (Hidden)'}
          </span>
          <span className="text-xs text-slate-500 leading-relaxed">
            {isPublic ? publicHint : privateHint}
          </span>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={isPublic}
        aria-label="Public visibility"
        onClick={onToggle}
        className={`relative w-11 h-6 shrink-0 rounded-full transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 ${isPublic ? 'bg-purple-600' : 'bg-slate-300'}`}
      >
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${isPublic ? 'translate-x-5' : 'translate-x-0'}`}></span>
      </button>
    </div>
  );
}
