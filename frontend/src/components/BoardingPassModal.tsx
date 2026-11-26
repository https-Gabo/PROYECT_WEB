'use client';

import { useEffect, useId, useRef } from 'react';
import {
  CheckCircle2,
  Printer,
  X,
  ArrowRight,
  ShieldCheck,
  ExternalLink,
  Calendar,
  Bus,
} from 'lucide-react';
import type { BookingItem } from '@/types';
import {
  formatCurrencyMXN,
  formatDepartureTime,
  formatFullDateTime,
} from '@/lib/format';
import { resolveIdentityDocumentUrl } from '@/lib/api';

interface BoardingPassModalProps {
  booking: BookingItem | null;
  onClose: () => void;
}

export function BoardingPassModal({ booking, onClose }: BoardingPassModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!booking) return;

    const previousFocus = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [booking, onClose]);

  if (!booking) return null;

  const docUrl = resolveIdentityDocumentUrl(booking);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-2 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        ref={dialogRef}
        className="animate-fade-up relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-hairline bg-white/95 px-4 py-3.5 backdrop-blur-sm sm:px-6 sm:py-4">
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-5 w-5 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <span id={titleId} className="text-sm font-bold text-ink">
              Compra confirmada
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-hairline px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas focus:outline-none focus:ring-2 focus:ring-ink/20"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Imprimir</span>
            </button>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate transition-colors hover:bg-canvas hover:text-ink focus:outline-none focus:ring-2 focus:ring-ink/20"
              aria-label="Cerrar pase de abordar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div id="printable-boarding-pass" className="p-4 sm:p-6">
          <div className="rounded-2xl bg-ink p-4 text-white sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/60 sm:text-[10px]">
                Chihuahueños S.A. de C.V. · Pase Digital
              </span>
              <span className="rounded-full bg-accent px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                {booking.bookingCode}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 sm:mt-5 sm:gap-4">
              <div className="min-w-0">
                <p className="font-mono text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {booking.trip.route.originCode}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-white/75 sm:text-xs">
                  {booking.trip.route.originState}
                </p>
              </div>

              <div className="flex flex-1 flex-col items-center">
                <div className="flex w-full items-center gap-1.5 sm:gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <span className="h-px flex-1 border-t border-dashed border-white/30" />
                  <ArrowRight className="h-4 w-4 shrink-0 text-accent" />
                  <span className="h-px flex-1 border-t border-dashed border-white/30" />
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                </div>
                <span className="mt-1.5 text-center font-mono text-[9px] text-white/60 sm:text-[10px]">
                  {booking.trip.route.serviceClass}
                </span>
              </div>

              <div className="min-w-0 text-right">
                <p className="font-mono text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {booking.trip.route.destinationCode}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-white/75 sm:text-xs">
                  {booking.trip.route.destinationState}
                </p>
              </div>
            </div>
          </div>

          <div className="my-4 flex items-center gap-3 sm:my-5">
            <span className="h-px flex-1 border-t border-dashed border-hairline" />
            <span className="font-mono text-[10px] uppercase tracking-widest text-slate">
              Detalle del viaje
            </span>
            <span className="h-px flex-1 border-t border-dashed border-hairline" />
          </div>

          <div className="grid grid-cols-1 gap-3.5 text-sm sm:grid-cols-2 sm:gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate">Pasajero</p>
              <p className="mt-0.5 break-words font-semibold text-ink">
                {booking.passengerName}
              </p>
              <p className="break-all text-xs text-slate">
                {booking.passengerEmail}
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-[11px] font-medium text-slate">Total pagado</p>
              <p className="mt-0.5 font-mono text-lg font-extrabold text-ink">
                {formatCurrencyMXN(booking.totalAmount)} MXN
              </p>
              <p className="text-xs text-slate">{booking.passengerPhone}</p>
            </div>

            <div>
              <p className="flex items-center gap-1 text-[11px] font-medium text-slate">
                <Calendar className="h-3 w-3" /> Salida
              </p>
              <p className="mt-0.5 text-xs font-semibold capitalize text-ink">
                {formatFullDateTime(booking.trip.departureTime)}
              </p>
            </div>

            <div className="sm:text-right">
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-slate">
                <Bus className="h-3 w-3" /> Unidad · Hora
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-ink">
                {booking.trip.busUnit} ·{' '}
                {formatDepartureTime(booking.trip.departureTime)}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-canvas p-3.5 sm:p-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate">
                Asientos asignados
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {booking.seats.map((seat) => (
                  <span
                    key={seat.id}
                    className="rounded-lg bg-accent px-2.5 py-1 font-mono text-xs font-bold text-white"
                  >
                    {seat.seatNumber}
                  </span>
                ))}
              </div>
            </div>

            {booking.identityVerifiedUploaded && docUrl ? (
              <a
                href={docUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
              >
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>ID verificada (enlace seguro)</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span className="rounded-xl border border-hairline bg-white px-3 py-2 text-xs font-medium text-slate">
                Sin archivo ID adjunto
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
