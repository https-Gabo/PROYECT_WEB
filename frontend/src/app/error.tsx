'use client';

import { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled app error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-canvas px-4 text-center">
      <div className="w-full max-w-md rounded-3xl border border-hairline bg-white p-8 shadow-elevated">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-ink">
          Algo salió mal
        </h1>
        <p className="mt-2 text-sm text-slate">
          Ocurrió un error inesperado al cargar esta vista. Tus reservaciones y
          asientos confirmados están seguros.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white shadow-accent transition-colors hover:bg-accent-hover"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reintentar</span>
        </button>
      </div>
    </div>
  );
}
