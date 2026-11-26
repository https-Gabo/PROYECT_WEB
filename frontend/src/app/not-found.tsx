import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-canvas px-4 text-center">
      <div className="w-full max-w-md rounded-3xl border border-hairline bg-white p-8 shadow-elevated">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-ink">
          <Compass className="h-6 w-6" />
        </div>
        <p className="mt-4 font-mono text-xs font-bold uppercase tracking-widest text-accent">
          Error 404
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-ink">
          Ruta no encontrada
        </h1>
        <p className="mt-2 text-sm text-slate">
          La dirección que buscas no existe en el sistema de Chihuahueños S.A.
          de C.V.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-ink px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver a boletos</span>
        </Link>
      </div>
    </div>
  );
}
