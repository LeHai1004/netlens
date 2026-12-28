'use client';

import { useRef, useState } from 'react';
import { FileJson, Sparkles, Trash2, UploadCloud } from 'lucide-react';

import type { Dictionary } from '@/lib/i18n';

interface DropzoneCardProps {
  dict: Dictionary;
  fileName: string | null;
  isLoading: boolean;
  isSampleLoading: boolean;
  onSelectFile: (file: File) => void;
  onLoadSample: () => void;
  onReset: () => void;
}

export function DropzoneCard({
  dict,
  fileName,
  isLoading,
  isSampleLoading,
  onSelectFile,
  onLoadSample,
  onReset,
}: DropzoneCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) {
      onSelectFile(file);
    }
  };

  return (
    <section
      aria-label="Import HAR capture"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`rounded-xl border border-dashed p-6 text-center transition-colors sm:p-8 ${
        dragging
          ? 'border-blue-400 bg-[#172f55]/60'
          : 'border-[#335180] bg-[radial-gradient(ellipse_at_50%_0%,#14213c_0%,#0e1423_58%,#0c111c_100%)]'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".har,.json,application/json"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="mx-auto mb-3 grid size-11 place-items-center rounded-xl border border-blue-400/30 bg-[#1a2e53] text-blue-300 shadow-[0_0_24px_#3b82f630]">
        <UploadCloud className="size-5" />
      </div>

      <h1 className="text-lg font-semibold tracking-tight text-zinc-100 sm:text-xl">
        {dict.dropzone.title}
      </h1>
      <p className="mx-auto mt-1.5 max-w-2xl text-sm text-muted">
        {dict.dropzone.subtitle}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          disabled={isLoading || isSampleLoading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-blue-400/25 bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
        >
          <FileJson className="size-4" />
          {dict.dropzone.chooseFile}
        </button>

        <button
          type="button"
          disabled={isLoading || isSampleLoading}
          onClick={onLoadSample}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-[#16161a] px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800 disabled:opacity-60"
        >
          <Sparkles className="size-4 text-amber-300" />
          {isSampleLoading
            ? dict.dropzone.loadingSample
            : dict.dropzone.loadSample}
        </button>
      </div>

      <p className="mt-3 text-xs text-muted">{dict.dropzone.hint}</p>

      {fileName && (
        <div className="mt-4 inline-flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel/90 px-3 py-1.5 text-xs">
          <span className="text-muted">{dict.dropzone.activeCapture}:</span>
          <code className="font-mono text-zinc-100">{fileName}</code>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-red-300 transition-colors hover:text-red-200"
          >
            <Trash2 className="size-3.5" />
            {dict.dropzone.reset}
          </button>
        </div>
      )}
    </section>
  );
}
