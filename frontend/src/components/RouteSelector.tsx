'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Search,
  Sparkles,
  Users,
  Calendar,
  MapPin,
} from 'lucide-react';
import type { RouteItem, TripSummary } from '@/types';
import {
  formatCurrencyMXN,
  formatDepartureDate,
  formatDepartureTime,
  formatDuration,
} from '@/lib/format';

interface RouteSelectorProps {
  routes: RouteItem[];
  selectedTripId: string | null;
  onSelectTrip: (route: RouteItem, trip: TripSummary) => void;
  loading: boolean;
}

export function RouteSelector({
  routes,
  selectedTripId,
  onSelectTrip,
  loading,
}: RouteSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter(
      (r) =>
        r.originState.toLowerCase().includes(q) ||
        r.destinationState.toLowerCase().includes(q) ||
        r.originCode.toLowerCase().includes(q) ||
        r.destinationCode.toLowerCase().includes(q) ||
        r.serviceClass.toLowerCase().includes(q),
    );
  }, [routes, searchQuery]);

  return (
    <section className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent/20 bg-accent-soft px-3 py-1 text-[10px] font-semibold text-accent sm:text-[11px]">
            <Sparkles className="h-3 w-3 shrink-0" />
            <span className="truncate">
              RESERVA EN TIEMPO REAL · SIN DUPLICIDAD
            </span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl lg:text-4xl">
            Viaja entre estados con{' '}
            <span className="text-accent">precisión y confort.</span>
          </h1>
          <p className="text-sm leading-relaxed text-slate sm:text-[15px]">
            Selecciona una ruta y horario para elegir tus asientos en el mapa
            interactivo. Los lugares que apartes se bloquean al instante para
            otros viajeros.
          </p>
        </div>

        <div className="relative w-full md:w-72 lg:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar por estado o código..."
            className="w-full rounded-xl border border-hairline bg-white py-2.5 pl-10 pr-4 text-base text-ink placeholder:text-slate/70 transition-all focus:border-ink focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="h-56 animate-pulse rounded-2xl border border-hairline bg-white p-5 sm:p-6"
            >
              <div className="h-4 w-24 rounded bg-canvas" />
              <div className="mt-4 h-7 w-4/5 rounded bg-canvas" />
              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div className="h-14 rounded-xl bg-canvas" />
                <div className="h-14 rounded-xl bg-canvas" />
                <div className="hidden h-14 rounded-xl bg-canvas sm:block" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredRoutes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-hairline bg-white px-4 py-14 text-center">
          <MapPin className="h-8 w-8 text-slate/50" />
          <p className="mt-3 text-sm font-semibold text-ink">
            No encontramos rutas para &ldquo;{searchQuery}&rdquo;
          </p>
          <p className="mt-1 text-xs text-slate">
            Prueba con otro estado o crea una nueva ruta desde Gestión de rutas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredRoutes.map((route) => {
            const hasSelectedTrip = route.trips.some(
              (t) => t.id === selectedTripId,
            );
            const upcomingTrips = route.trips.slice(0, 6);

            return (
              <article
                key={route.id}
                className={`group relative flex min-w-0 flex-col justify-between rounded-2xl border bg-white p-4 transition-all duration-300 sm:p-6 ${
                  hasSelectedTrip
                    ? 'border-accent shadow-elevated ring-1 ring-accent/20'
                    : 'border-hairline shadow-subtle hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-elevated'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                        {route.originCode}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent transition-transform duration-200 group-hover:translate-x-0.5" />
                      <span className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                        {route.destinationCode}
                      </span>
                      <span className="rounded-full border border-hairline px-2 py-0.5 text-[10px] font-medium text-slate sm:px-2.5 sm:text-[11px]">
                        {route.serviceClass}
                      </span>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="font-mono text-lg font-bold tracking-tight text-ink sm:text-xl">
                        {formatCurrencyMXN(route.basePrice)}
                      </p>
                      <p className="text-[10px] text-slate sm:text-[11px]">
                        MXN / boleto
                      </p>
                    </div>
                  </div>

                  <h2 className="mt-3 text-base font-bold leading-snug tracking-tight text-ink sm:text-lg lg:text-xl">
                    {route.originState}{' '}
                    <span className="font-normal text-slate/60">—</span>{' '}
                    {route.destinationState}
                  </h2>

                  {route.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate">
                      {route.description}
                    </p>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-ink/60" />
                      {formatDuration(route.durationMinutes)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-ink/60" />
                      {route.trips.length} salidas
                    </span>
                  </div>
                </div>

                <div className="mt-4 border-t border-hairline pt-4 sm:mt-5">
                  <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate">
                    Elige una salida
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {upcomingTrips.map((trip) => {
                      const isSelected = trip.id === selectedTripId;
                      const isSoldOut = trip.availableSeats === 0;
                      return (
                        <button
                          key={trip.id}
                          type="button"
                          disabled={isSoldOut}
                          onClick={() => onSelectTrip(route, trip)}
                          className={`group/btn flex min-w-0 flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-all duration-200 active:scale-[0.98] ${
                            isSelected
                              ? 'border-accent bg-accent text-white shadow-accent'
                              : isSoldOut
                                ? 'cursor-not-allowed border-hairline bg-canvas/70 text-slate/50'
                                : 'border-hairline bg-canvas/50 text-ink hover:border-ink hover:bg-white'
                          }`}
                        >
                          <span className="font-mono text-sm font-bold leading-none">
                            {formatDepartureTime(trip.departureTime)}
                          </span>
                          <span
                            className={`mt-1 truncate text-[10px] capitalize ${
                              isSelected ? 'text-white/85' : 'text-slate'
                            }`}
                          >
                            {formatDepartureDate(trip.departureTime)}
                          </span>
                          <span
                            className={`mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold ${
                              isSelected
                                ? 'text-white'
                                : trip.availableSeats <= 5
                                  ? 'text-accent'
                                  : 'text-emerald-700'
                            }`}
                          >
                            <Users className="h-2.5 w-2.5 shrink-0" />
                            {isSoldOut
                              ? 'Agotado'
                              : `${trip.availableSeats} lib.`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
