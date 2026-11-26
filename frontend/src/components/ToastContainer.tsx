'use client';

import {
  CheckCircle2,
  AlertTriangle,
  Info,
  XCircle,
  X,
} from 'lucide-react';
import type { ToastMessage } from '@/types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-20 z-50 flex flex-col gap-2 md:inset-x-auto md:bottom-5 md:right-5 md:w-full md:max-w-sm"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          ) : toast.type === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          ) : toast.type === 'error' ? (
            <XCircle className="h-4 w-4 text-red-600" />
          ) : (
            <Info className="h-4 w-4 text-accent" />
          );

        return (
          <div
            key={toast.id}
            className="pointer-events-auto animate-slide-in flex items-start gap-3 rounded-2xl border border-hairline bg-white/95 p-3.5 shadow-elevated backdrop-blur-md"
          >
            <div className="mt-0.5 shrink-0">{icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-slate">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-lg p-1 text-slate transition-colors hover:bg-canvas hover:text-ink"
              aria-label="Cerrar notificación"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
