'use client';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Loader2,
  Trash2,
  User,
  Mail,
  Phone,
  X,
  Ticket,
} from 'lucide-react';
import type { SeatItem, TripDetail } from '@/types';
import { formatCountdown, formatCurrencyMXN } from '@/lib/format';
import { IdentityUploadDropzone } from './IdentityUploadDropzone';

interface CheckoutPanelProps {
  trip: TripDetail;
  selectedSeats: SeatItem[];
  onRemoveSeat: (seat: SeatItem) => void;
  onReleaseAll: () => void;
  onSubmitBooking: (payload: {
    passengerName: string;
    passengerEmail: string;
    passengerPhone: string;
    identityDocument: File | null;
  }) => Promise<void>;
  submitting: boolean;
}

const HOLD_TOTAL_MS = 5 * 60 * 1000;

export function CheckoutPanel({
  trip,
  selectedSeats,
  onRemoveSeat,
  onReleaseAll,
  onSubmitBooking,
  submitting,
}: CheckoutPanelProps) {
  const [passengerName, setPassengerName] = useState('');
  const [passengerEmail, setPassengerEmail] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [identityFile, setIdentityFile] = useState<File | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);

  const earliestExpiry = selectedSeats.reduce<number | null>((acc, seat) => {
    if (!seat.lockExpiresAt) return acc;
    const ts = new Date(seat.lockExpiresAt).getTime();
    return acc === null ? ts : Math.min(acc, ts);
  }, null);

  useEffect(() => {
    if (!earliestExpiry) {
      setRemainingMs(0);
      return;
    }

    const tick = () => {
      setRemainingMs(Math.max(0, earliestExpiry - Date.now()));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [earliestExpiry]);

  const totalAmount = selectedSeats.length * trip.price;
  const progressPct = Math.min(
    100,
    Math.max(0, (remainingMs / HOLD_TOTAL_MS) * 100),
  );
  const isUrgent = remainingMs > 0 && remainingMs < 60_000;

  const canSubmit =
    selectedSeats.length > 0 &&
    passengerName.trim().length >= 3 &&
    passengerEmail.trim().includes('@') &&
    passengerPhone.trim().length >= 7 &&
    !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    await onSubmitBooking({
      passengerName: passengerName.trim(),
      passengerEmail: passengerEmail.trim(),
      passengerPhone: passengerPhone.trim(),
      identityDocument: identityFile,
    });
    setPassengerName('');
    setPassengerEmail('');
    setPassengerPhone('');
    setIdentityFile(null);
  };

  return (
    <aside
      id="checkout-panel"
      className="min-w-0 scroll-mt-20 rounded-2xl border border-hairline bg-white p-4 shadow-subtle sm:rounded-3xl sm:p-6 lg:sticky lg:top-24"
    >
      <div className="flex items-center justify-between gap-3 border-b border-hairline pb-4">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate">
            Resumen de compra
          </p>
          <h3 className="mt-0.5 truncate text-base font-bold tracking-tight text-ink sm:text-lg">
            {trip.route.originState} → {trip.route.destinationState}
          </h3>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <Ticket className="h-4 w-4" />
        </div>
      </div>

      {/* Selected Seats + Live Lock Timer */}
      <div className="mt-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink">
            Asientos apartados ({selectedSeats.length})
          </span>
          {selectedSeats.length > 0 && (
            <button
              type="button"
              onClick={onReleaseAll}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate transition-colors hover:text-red-600"
            >
              <Trash2 className="h-3 w-3" />
              Liberar
            </button>
          )}
        </div>

        {selectedSeats.length === 0 ? (
          <div className="mt-2.5 rounded-2xl border border-dashed border-hairline bg-canvas/60 px-4 py-6 text-center">
            <p className="text-xs font-semibold text-ink">
              Ningún asiento seleccionado
            </p>
            <p className="mt-1 text-[11px] text-slate">
              Toca los asientos disponibles del mapa para apartarlos en tiempo
              real.
            </p>
          </div>
        ) : (
          <div className="mt-2.5 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {selectedSeats.map((seat) => (
                <span
                  key={seat.id}
                  className="animate-seat-pop inline-flex items-center gap-1.5 rounded-xl bg-ink px-2.5 py-1.5 font-mono text-xs font-semibold text-white"
                >
                  {seat.seatNumber}
                  <button
                    type="button"
                    onClick={() => onRemoveSeat(seat)}
                    className="rounded-full p-0.5 text-white/70 transition-colors hover:bg-white/15 hover:text-white"
                    aria-label={`Quitar asiento ${seat.seatNumber}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            {/* Countdown progress */}
            <div
              className={`rounded-xl border px-3 py-2.5 transition-colors ${
                isUrgent
                  ? 'border-red-200 bg-red-50/70'
                  : 'border-hairline bg-canvas/70'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate">
                  <Clock
                    className={`h-3.5 w-3.5 ${
                      isUrgent ? 'text-red-600' : 'text-accent'
                    }`}
                  />
                  Bloqueo temporal activo
                </span>
                <span
                  className={`font-mono font-bold ${
                    isUrgent ? 'text-red-600' : 'text-ink'
                  }`}
                >
                  {formatCountdown(remainingMs)}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-hairline">
                <div
                  className={`h-full rounded-full transition-all duration-1000 ${
                    isUrgent ? 'bg-red-500' : 'bg-accent'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Passenger Form */}
      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <div className="space-y-2.5">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink">
              Nombre completo del pasajero
            </span>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate/70" />
              <input
                type="text"
                required
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                placeholder="Ej. Sofía Hernández López"
                className="w-full rounded-xl border border-hairline bg-canvas/40 py-2.5 pl-9 pr-3 text-base text-ink placeholder:text-slate/60 transition-all focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
              />
            </div>
          </label>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink">
                Correo electrónico
              </span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate/70" />
                <input
                  type="email"
                  required
                  value={passengerEmail}
                  onChange={(e) => setPassengerEmail(e.target.value)}
                  placeholder="sofia@correo.mx"
                  className="w-full rounded-xl border border-hairline bg-canvas/40 py-2.5 pl-9 pr-3 text-base text-ink placeholder:text-slate/60 transition-all focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink">
                Teléfono
              </span>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate/70" />
                <input
                  type="tel"
                  required
                  value={passengerPhone}
                  onChange={(e) => setPassengerPhone(e.target.value)}
                  placeholder="614 123 4567"
                  className="w-full rounded-xl border border-hairline bg-canvas/40 py-2.5 pl-9 pr-3 text-base text-ink placeholder:text-slate/60 transition-all focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                />
              </div>
            </label>
          </div>
        </div>

        {/* BONUS: Identity Verification Document Upload */}
        <div className="pt-1">
          <IdentityUploadDropzone
            file={identityFile}
            onFileChange={setIdentityFile}
          />
        </div>

        {/* Totals & Submit */}
        <div className="border-t border-hairline pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate">
              Total ({selectedSeats.length}{' '}
              {selectedSeats.length === 1 ? 'boleto' : 'boletos'})
            </span>
            <span className="font-mono text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {formatCurrencyMXN(totalAmount)}
              <span className="ml-1 text-xs font-semibold text-slate">MXN</span>
            </span>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="group mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3.5 text-sm font-bold text-white shadow-accent transition-all duration-200 hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-hairline disabled:text-slate disabled:shadow-none"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Confirmando boletos...</span>
              </>
            ) : (
              <>
                <span>Confirmar compra</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </>
            )}
          </button>
        </div>
      </form>
    </aside>
  );
}
