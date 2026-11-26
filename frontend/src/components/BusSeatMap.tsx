'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Lock,
  Check,
  Loader2,
  Armchair,
  ShieldCheck,
  Wifi,
  Zap,
} from 'lucide-react';
import type { SeatItem, TripDetail } from '@/types';
import {
  formatDepartureDate,
  formatDepartureTime,
  formatDuration,
} from '@/lib/format';

interface BusSeatMapProps {
  trip: TripDetail;
  seats: SeatItem[];
  sessionId: string;
  busySeatIds: Set<string>;
  onToggleSeat: (seat: SeatItem) => void;
}

export function BusSeatMap({
  trip,
  seats,
  sessionId,
  busySeatIds,
  onToggleSeat,
}: BusSeatMapProps) {
  const [hoveredSeat, setHoveredSeat] = useState<SeatItem | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const hasAnyLocked = useMemo(
    () => seats.some((s) => s.status === 'LOCKED'),
    [seats],
  );

  // Reactive 1s expiration ticker so expired locks visually clear instantaneously
  useEffect(() => {
    if (!hasAnyLocked) return;
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [hasAnyLocked]);

  const columns = useMemo(() => {
    const layoutCols = trip.route?.busLayout?.columns;
    if (Array.isArray(layoutCols) && layoutCols.length >= 2) {
      return layoutCols;
    }
    return ['A', 'B', 'C', 'D'];
  }, [trip.route?.busLayout?.columns]);

  const aisleAfterIndex = trip.route?.busLayout?.aisleAfterIndex ?? 2;
  const leftCols = columns.slice(0, aisleAfterIndex);
  const rightCols = columns.slice(aisleAfterIndex);

  const rows = useMemo(() => {
    const grouped = new Map<number, SeatItem[]>();
    for (const seat of seats) {
      const list = grouped.get(seat.rowNumber) ?? [];
      list.push(seat);
      grouped.set(seat.rowNumber, list);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [seats]);

  const stats = useMemo(() => {
    let available = 0;
    let mine = 0;
    let others = 0;
    let sold = 0;

    for (const seat of seats) {
      if (seat.status === 'SOLD') {
        sold++;
      } else if (
        seat.status === 'LOCKED' &&
        seat.lockExpiresAt &&
        new Date(seat.lockExpiresAt).getTime() > nowMs
      ) {
        if (seat.lockedBySession === sessionId) mine++;
        else others++;
      } else {
        available++;
      }
    }

    return { available, mine, others, sold };
  }, [seats, sessionId, nowMs]);

  const getVisualState = (seat: SeatItem) => {
    if (seat.status === 'SOLD') return 'SOLD' as const;
    if (
      seat.status === 'LOCKED' &&
      seat.lockExpiresAt &&
      new Date(seat.lockExpiresAt).getTime() > nowMs
    ) {
      return seat.lockedBySession === sessionId
        ? ('MINE' as const)
        : ('LOCKED_BY_OTHER' as const);
    }
    return 'AVAILABLE' as const;
  };

  const renderSeatButton = (seat: SeatItem) => {
    const state = getVisualState(seat);
    const isBusy = busySeatIds.has(seat.id);
    const isDisabled = state === 'SOLD' || state === 'LOCKED_BY_OTHER' || isBusy;
    const isWindow =
      seat.columnLetter === columns[0] ||
      seat.columnLetter === columns[columns.length - 1];

    let styleClass =
      'border-hairline bg-white text-ink hover:-translate-y-0.5 hover:border-ink hover:shadow-md active:scale-95 cursor-pointer';

    if (state === 'MINE') {
      styleClass =
        'animate-seat-pop border-accent bg-accent text-white shadow-accent ring-2 ring-accent/25 cursor-pointer hover:bg-accent-hover active:scale-95';
    } else if (state === 'LOCKED_BY_OTHER') {
      styleClass =
        'border-amber-300 bg-amber-50 text-amber-800 cursor-not-allowed';
    } else if (state === 'SOLD') {
      styleClass =
        'border-hairline bg-canvas text-slate/45 sold-hatch cursor-not-allowed';
    }

    const label =
      state === 'LOCKED_BY_OTHER'
        ? `Asiento ${seat.seatNumber}: Seleccionado por otro usuario`
        : state === 'SOLD'
          ? `Asiento ${seat.seatNumber}: Vendido`
          : state === 'MINE'
            ? `Asiento ${seat.seatNumber}: Seleccionado por ti, clic para liberar`
            : `Asiento ${seat.seatNumber} (${isWindow ? 'Ventana' : 'Pasillo'})`;

    return (
      <button
        key={seat.id}
        type="button"
        disabled={isDisabled}
        aria-label={label}
        aria-pressed={state === 'MINE'}
        onClick={() => onToggleSeat(seat)}
        onMouseEnter={() => setHoveredSeat(seat)}
        onMouseLeave={() => setHoveredSeat(null)}
        title={label}
        className={`relative flex h-11 w-full max-w-[3.5rem] flex-col items-center justify-center rounded-xl border text-xs font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-accent/40 sm:h-14 ${styleClass}`}
      >
        <span
          className={`absolute -top-[3px] h-1 w-5 rounded-full transition-colors sm:w-6 ${
            state === 'MINE'
              ? 'bg-white/70'
              : state === 'LOCKED_BY_OTHER'
                ? 'bg-amber-400'
                : state === 'SOLD'
                  ? 'bg-slate/20'
                  : 'bg-hairline'
          }`}
        />

        {isBusy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : state === 'LOCKED_BY_OTHER' ? (
          <>
            <Lock className="h-3 w-3 text-amber-600 sm:h-3.5 sm:w-3.5" />
            <span className="mt-0.5 font-mono text-[9px] font-bold sm:text-[10px]">
              {seat.seatNumber}
            </span>
            <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
            </span>
          </>
        ) : state === 'MINE' ? (
          <>
            <Check className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />
            <span className="font-mono text-[9px] font-bold sm:text-[10px]">
              {seat.seatNumber}
            </span>
          </>
        ) : (
          <span className="font-mono text-[11px] font-bold sm:text-xs">
            {seat.seatNumber}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-w-0 rounded-2xl border border-hairline bg-white p-4 shadow-subtle sm:rounded-3xl sm:p-6 lg:p-7">
      <div className="flex flex-col gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-center sm:justify-between sm:pb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-slate">
            <span className="font-mono font-semibold text-ink">
              {trip.route.originCode} → {trip.route.destinationCode}
            </span>
            <span>·</span>
            <span className="capitalize">
              {formatDepartureDate(trip.departureTime)}
            </span>
            <span>·</span>
            <span className="font-mono font-semibold text-ink">
              {formatDepartureTime(trip.departureTime)}
            </span>
          </div>
          <h3 className="mt-1 truncate text-base font-bold tracking-tight text-ink sm:text-lg">
            Mapa de asientos — {trip.busUnit} ({trip.totalSeats} plazas)
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate sm:gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1">
            <Wifi className="h-3 w-3 text-ink" /> Wi-Fi
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1">
            <Zap className="h-3 w-3 text-ink" /> USB-C
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1">
            <ShieldCheck className="h-3 w-3 text-accent" />{' '}
            {formatDuration(trip.route.durationMinutes)}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2.5 rounded-2xl bg-canvas/80 px-3.5 py-3 sm:mt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px] sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:text-xs">
          <span className="flex items-center gap-1.5 font-medium text-ink">
            <span className="h-3.5 w-3.5 shrink-0 rounded-md border border-hairline bg-white" />
            Disponible ({stats.available})
          </span>
          <span className="flex items-center gap-1.5 font-medium text-ink">
            <span className="h-3.5 w-3.5 shrink-0 rounded-md bg-accent" />
            Tuyo ({stats.mine})
          </span>
          <span className="flex items-center gap-1.5 font-medium text-amber-800">
            <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-md border border-amber-300 bg-amber-100">
              <Lock className="h-2.5 w-2.5 text-amber-700" />
            </span>
            En proceso ({stats.others})
          </span>
          <span className="flex items-center gap-1.5 font-medium text-slate">
            <span className="h-3.5 w-3.5 shrink-0 rounded-md border border-hairline bg-canvas sold-hatch" />
            Vendido ({stats.sold})
          </span>
        </div>

        <div className="font-mono text-[10px] text-slate sm:text-[11px]">
          {hoveredSeat ? (
            <span>
              Asiento{' '}
              <strong className="text-ink">{hoveredSeat.seatNumber}</strong> ·{' '}
              {hoveredSeat.columnLetter === columns[0] ||
              hoveredSeat.columnLetter === columns[columns.length - 1]
                ? 'Ventana'
                : 'Pasillo'}
            </span>
          ) : (
            <span>
              {trip.route.busLayout?.name || 'Cabina Ejecutiva'} · Máx. 6
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 flex justify-center sm:mt-6">
        <div className="w-full max-w-md rounded-3xl border-2 border-ink/10 bg-canvas/50 p-3 sm:rounded-[2rem] sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-dashed border-hairline pb-3.5 sm:mb-5 sm:pb-4">
            <div className="flex items-center gap-2 rounded-xl border border-hairline bg-white px-2.5 py-1.5 sm:px-3">
              <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink/70 text-ink sm:h-6 sm:w-6">
                <Armchair className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </div>
              <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-slate sm:text-[10px]">
                Operador
              </span>
            </div>

            <span className="rounded-full bg-white px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-slate sm:px-3 sm:text-[10px]">
              Frente · Acceso
            </span>
          </div>

          <div
            className="mb-2.5 grid items-center justify-items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate sm:mb-3 sm:gap-2"
            style={{
              gridTemplateColumns: `repeat(${leftCols.length}, minmax(0, 1fr)) 1.75rem repeat(${rightCols.length}, minmax(0, 1fr))`,
            }}
          >
            {leftCols.map((col, idx) => (
              <span key={col}>
                {col}
                <span className="hidden sm:inline">
                  {idx === 0 ? ' · Vent' : ' · Pas'}
                </span>
              </span>
            ))}
            <span className="text-[8px] text-slate/50 sm:text-[9px]">Pas</span>
            {rightCols.map((col, idx) => (
              <span key={col}>
                {col}
                <span className="hidden sm:inline">
                  {idx === rightCols.length - 1 ? ' · Vent' : ' · Pas'}
                </span>
              </span>
            ))}
          </div>

          <div className="space-y-2 sm:space-y-2.5">
            {rows.map(([rowNumber, rowSeats]) => (
              <div
                key={rowNumber}
                className="grid items-center justify-items-center gap-1.5 sm:gap-2"
                style={{
                  gridTemplateColumns: `repeat(${leftCols.length}, minmax(0, 1fr)) 1.75rem repeat(${rightCols.length}, minmax(0, 1fr))`,
                }}
              >
                {leftCols.map((col) => {
                  const seat = rowSeats.find((s) => s.columnLetter === col);
                  return (
                    <div key={col} className="flex w-full justify-center">
                      {seat && renderSeatButton(seat)}
                    </div>
                  );
                })}
                <div className="flex h-full items-center justify-center font-mono text-[10px] font-semibold text-slate/50">
                  {String(rowNumber).padStart(2, '0')}
                </div>
                {rightCols.map((col) => {
                  const seat = rowSeats.find((s) => s.columnLetter === col);
                  return (
                    <div key={col} className="flex w-full justify-center">
                      {seat && renderSeatButton(seat)}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-dashed border-hairline pt-3 font-mono text-[9px] uppercase tracking-[0.1em] text-slate sm:mt-5 sm:pt-3.5 sm:text-[10px]">
            <span>Sanitarios WC</span>
            <span>Salida de emergencia</span>
          </div>
        </div>
      </div>
    </div>
  );
}
