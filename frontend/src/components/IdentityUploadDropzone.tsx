'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  X,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { formatFileSize } from '@/lib/format';

interface IdentityUploadDropzoneProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
}

const ACCEPTED_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function IdentityUploadDropzone({
  file,
  onFileChange,
}: IdentityUploadDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const validateAndSetFile = (candidate: File | null) => {
    setError(null);
    if (!candidate) {
      onFileChange(null);
      return;
    }

    if (!ACCEPTED_TYPES.includes(candidate.type)) {
      setError('Formato no soportado. Usa JPG, PNG, WEBP o PDF.');
      return;
    }

    if (candidate.size > MAX_SIZE_BYTES) {
      setError('El archivo supera el límite de 5 MB.');
      return;
    }

    onFileChange(candidate);
  };

  const handleDrop = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0] ?? null;
    validateAndSetFile(droppedFile);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label
          htmlFor={inputId}
          className="flex items-center gap-1.5 text-xs font-semibold text-ink"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-accent" />
          <span>Verificación de identidad</span>
        </label>
        <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-accent">
          INE / PASAPORTE
        </span>
      </div>

      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.pdf"
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null;
          validateAndSetFile(picked);
          e.target.value = '';
        }}
      />

      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          aria-describedby={`${inputId}-hint`}
          className={`group flex w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-accent/20 ${
            isDragging
              ? 'scale-[1.01] border-accent bg-accent-soft/60'
              : 'border-hairline bg-canvas/60 hover:border-ink/40 hover:bg-canvas'
          }`}
        >
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
              isDragging
                ? 'bg-accent text-white'
                : 'bg-white text-ink shadow-sm group-hover:bg-accent group-hover:text-white'
            }`}
          >
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="mt-2.5 text-xs font-semibold text-ink">
            Arrastra tu identificación o haz clic para subir
          </span>
          <span
            id={`${inputId}-hint`}
            className="mt-0.5 font-mono text-[10px] text-slate"
          >
            JPG, PNG, WEBP o PDF · Máximo 5 MB (validación binaria)
          </span>
        </button>
      ) : (
        <div className="animate-fade-up flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Vista previa de identificación"
              className="h-12 w-12 shrink-0 rounded-xl border border-emerald-200 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-accent shadow-sm">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <p className="truncate text-xs font-semibold text-ink">
                {file.name}
              </p>
            </div>
            <p className="mt-0.5 font-mono text-[10px] text-emerald-800">
              {formatFileSize(file.size)} · Listo para verificación
            </p>
          </div>

          <button
            type="button"
            onClick={() => onFileChange(null)}
            className="rounded-lg p-1.5 text-slate transition-colors hover:bg-white hover:text-ink focus:outline-none focus:ring-2 focus:ring-ink/20"
            aria-label="Quitar archivo seleccionado"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-xs font-medium text-red-600"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
