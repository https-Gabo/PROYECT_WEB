'use client';

import { useEffect, useState } from 'react';
import {
  Search,
  Ticket,
  Loader2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  ExternalLink,
  Mail,
} from 'lucide-react';
import type { BookingItem, RecentBookingEntry } from '@/types';
import { fetchBookingByCode, resolveIdentityDocumentUrl } from '@/lib/api';
import { getRecentBookings } from '@/lib/session';
import { formatCurrencyMXN, formatFullDateTime } from '@/lib/format';
import { Navbar } from './Navbar';
import { BoardingPassModal } from './BoardingPassModal';

export function BookingLookupView() {
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [recentBookings, setRecentBookings] = useState<RecentBookingEntry[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [foundBooking, setFoundBooking] = useState<BookingItem | null>(null);
  const [modalBooking, setModalBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    setRecentBookings(getRecentBookings());
  }, []);

  const searchBooking = async (targetCode: string, targetEmail: string) => {
    const cleanCode = targetCode.trim().toUpperCase();
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanCode || !cleanEmail) return;

    setLoading(true);
    setError(null);

    try {
      const booking = await fetchBookingByCode(cleanCode, cleanEmail);
      setFoundBooking(booking);
    } catch (err) {
      setFoundBooking(null);
      setError(
        err instanceof Error ? err.message : 'No encontramos esa reservación.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchBooking(code, email);
  };

  const docUrl = foundBooking ? resolveIdentityDocumentUrl(foundBooking) : null;

  return (
    <>
      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 pb-24 sm:px-6 sm:py-10 md:pb-10 lg:px-8">
        <div className="space-y-2 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-slate">
            Consulta protegida
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Consulta tu pase de abordar
          </h1>
          <p className="mx-auto max-w-lg text-sm text-slate">
            Ingresa tu folio (<span className="font-mono font-semibold text-ink">CHH-XXXXXX</span>) y el
            correo con el que compraste para proteger tus datos personales.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-2 rounded-2xl border border-hairline bg-white p-2.5 shadow-subtle sm:mt-8 sm:grid-cols-[0.85fr_1.15fr_auto]"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="CHH-XXXXXX"
              className="w-full rounded-xl bg-canvas/50 py-2.5 pl-9 pr-3 font-mono text-base font-semibold uppercase text-ink placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink/10 sm:text-sm"
            />
          </div>

          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@pasajero.mx"
              className="w-full rounded-xl bg-canvas/50 py-2.5 pl-9 pr-3 text-base text-ink placeholder:text-slate/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink/10 sm:text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !code.trim() || !email.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white shadow-accent transition-all hover:bg-accent-hover disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <span>Buscar</span>
            )}
          </button>
        </form>

        {recentBookings.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs text-slate">Compras recientes:</span>
            {recentBookings.map((recent) => (
              <button
                key={recent.code}
                type="button"
                onClick={() => {
                  setCode(recent.code);
                  setEmail(recent.email);
                  searchBooking(recent.code, recent.email);
                }}
                className="rounded-full border border-hairline bg-white px-3 py-1 font-mono text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
              >
                {recent.code}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mx-auto mt-6 flex max-w-xl items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {foundBooking && (
          <div className="animate-fade-up mx-auto mt-8 max-w-xl rounded-2xl border border-hairline bg-white p-5 shadow-elevated sm:rounded-3xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
              <div className="min-w-0">
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-xs font-bold text-accent">
                  {foundBooking.bookingCode}
                </span>
                <h2 className="mt-2 flex flex-wrap items-center gap-1.5 text-lg font-bold text-ink sm:text-xl">
                  <span>{foundBooking.trip.route.originState}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-accent" />
                  <span>{foundBooking.trip.route.destinationState}</span>
                </h2>
                <p className="mt-0.5 text-xs capitalize text-slate">
                  {formatFullDateTime(foundBooking.trip.departureTime)} ·{' '}
                  {foundBooking.trip.busUnit}
                </p>
              </div>
              <p className="font-mono text-lg font-extrabold text-ink">
                {formatCurrencyMXN(foundBooking.totalAmount)}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] text-slate">Pasajero</p>
                <p className="text-sm font-semibold text-ink">
                  {foundBooking.passengerName}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {foundBooking.seats.map((seat) => (
                  <span
                    key={seat.id}
                    className="rounded-lg bg-ink px-2.5 py-1 font-mono text-xs font-bold text-white"
                  >
                    {seat.seatNumber}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
              {docUrl ? (
                <a
                  href={docUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Descargar identificación (enlace seguro)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="text-xs text-slate">
                  Sin documento de identidad adjunto
                </span>
              )}

              <button
                type="button"
                onClick={() => setModalBooking(foundBooking)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-accent sm:w-auto sm:py-2"
              >
                <Ticket className="h-3.5 w-3.5" />
                <span>Abrir pase completo</span>
              </button>
            </div>
          </div>
        )}
      </main>

      <BoardingPassModal
        booking={modalBooking}
        onClose={() => setModalBooking(null)}
      />
    </>
  );
}
