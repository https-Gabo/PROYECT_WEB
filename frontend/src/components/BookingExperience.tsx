'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, ArrowLeft, ArrowDown } from 'lucide-react';
import type {
  BookingItem,
  RouteItem,
  SeatItem,
  SeatUpdateEvent,
  SignedSession,
  ToastMessage,
  TripDetail,
  TripSummary,
} from '@/types';
import {
  createBooking,
  fetchRoutes,
  fetchTripDetail,
  lockSeat,
  releaseAllTripLocks,
  unlockSeat,
} from '@/lib/api';
import { getSeatsSocket } from '@/lib/socket';
import {
  clearSignedSession,
  getOrIssueSignedSession,
  saveRecentBooking,
} from '@/lib/session';
import { formatCurrencyMXN } from '@/lib/format';
import { Navbar } from './Navbar';
import { RouteSelector } from './RouteSelector';
import { BusSeatMap } from './BusSeatMap';
import { CheckoutPanel } from './CheckoutPanel';
import { BoardingPassModal } from './BoardingPassModal';
import { ToastContainer } from './ToastContainer';

export function BookingExperience() {
  const [session, setSession] = useState<SignedSession | null>(null);
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [loadingRoutes, setLoadingRoutes] = useState(true);
  const [selectedTrip, setSelectedTrip] = useState<TripDetail | null>(null);
  const [loadingTrip, setLoadingTrip] = useState(false);
  const [seats, setSeats] = useState<SeatItem[]>([]);
  const [busySeatIds, setBusySeatIds] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(
    null,
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const seatMapSectionRef = useRef<HTMLDivElement | null>(null);
  const activeTripIdRef = useRef<string | null>(null);
  const tripAbortRef = useRef<AbortController | null>(null);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const loadRoutes = useCallback(async () => {
    try {
      const res = await fetchRoutes(false, 1, 30);
      setRoutes(res.data);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'No se pudieron cargar las rutas',
        description:
          err instanceof Error
            ? err.message
            : 'Verifica la conexión con la API.',
      });
    } finally {
      setLoadingRoutes(false);
    }
  }, [pushToast]);

  // Bootstrap server-signed HMAC session + initial routes
  useEffect(() => {
    let active = true;
    getOrIssueSignedSession()
      .then((issued) => {
        if (active) setSession(issued);
      })
      .catch(() => {
        pushToast({
          type: 'error',
          title: 'Error iniciando sesión segura',
          description: 'Recarga la página para reconectar con la API.',
        });
      });

    loadRoutes();
    return () => {
      active = false;
      tripAbortRef.current?.abort();
    };
  }, [loadRoutes, pushToast]);

  // WebSocket lifecycle using verified HMAC sessionToken
  useEffect(() => {
    if (!session?.sessionToken) return;
    const socket = getSeatsSocket(session.sessionToken);

    const handleConnect = () => {
      setWsConnected(true);
      if (activeTripIdRef.current) {
        socket.emit('trip:join', {
          tripId: activeTripIdRef.current,
          sessionToken: session.sessionToken,
        });
      }
    };

    const handleDisconnect = () => {
      setWsConnected(false);
    };

    const handleSnapshot = (payload: { tripId: string; seats: SeatItem[] }) => {
      if (payload.tripId === activeTripIdRef.current) {
        setSeats(payload.seats);
      }
    };

    const handleUpdated = (payload: SeatUpdateEvent) => {
      if (payload.tripId === activeTripIdRef.current) {
        setSeats(payload.seats);

        if (
          payload.event &&
          payload.event.actorSessionId &&
          payload.event.actorSessionId !== session.sessionId
        ) {
          const seatList = payload.event.seatNumbers.join(', ');
          if (payload.event.type === 'LOCKED') {
            pushToast({
              type: 'warning',
              title: `Asiento ${seatList} apartado en vivo`,
              description:
                'Otro cliente seleccionó este asiento en este momento.',
            });
          } else if (payload.event.type === 'SOLD') {
            pushToast({
              type: 'info',
              title: `Asiento ${seatList} vendido`,
              description: 'Se actualizó la disponibilidad en tiempo real.',
            });
          }
        } else if (payload.event?.type === 'EXPIRED') {
          pushToast({
            type: 'info',
            title: 'Asientos liberados automáticamente',
            description: `Disponibles de nuevo: ${payload.event.seatNumbers.join(', ')}`,
          });
        }
      }

      fetchRoutes(false, 1, 30)
        .then((res) => setRoutes(res.data))
        .catch(() => {});
    };

    if (socket.connected) {
      setWsConnected(true);
    }

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('seats:snapshot', handleSnapshot);
    socket.on('seats:updated', handleUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('seats:snapshot', handleSnapshot);
      socket.off('seats:updated', handleUpdated);
    };
  }, [session, pushToast]);

  const handleSelectTrip = async (_route: RouteItem, trip: TripSummary) => {
    if (
      activeTripIdRef.current &&
      activeTripIdRef.current !== trip.id &&
      session?.sessionToken
    ) {
      releaseAllTripLocks(
        activeTripIdRef.current,
        session.sessionToken,
      ).catch(() => {});
    }

    tripAbortRef.current?.abort();
    const controller = new AbortController();
    tripAbortRef.current = controller;

    setLoadingTrip(true);
    try {
      const detail = await fetchTripDetail(trip.id, controller.signal);
      activeTripIdRef.current = detail.id;
      setSelectedTrip(detail);
      setSeats(detail.seats);

      if (session?.sessionToken) {
        const socket = getSeatsSocket(session.sessionToken);
        socket.emit('trip:join', {
          tripId: detail.id,
          sessionToken: session.sessionToken,
        });
      }

      setTimeout(() => {
        seatMapSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 80);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      pushToast({
        type: 'error',
        title: 'Error cargando salida',
        description:
          err instanceof Error ? err.message : 'Intenta nuevamente.',
      });
    } finally {
      setLoadingTrip(false);
    }
  };

  const mySelectedSeats = useMemo(() => {
    if (!session?.sessionId) return [];
    const now = Date.now();
    return seats.filter(
      (seat) =>
        seat.status === 'LOCKED' &&
        seat.lockedBySession === session.sessionId &&
        seat.lockExpiresAt !== null &&
        new Date(seat.lockExpiresAt).getTime() > now,
    );
  }, [seats, session]);

  const handleToggleSeat = async (seat: SeatItem) => {
    if (!selectedTrip || !session?.sessionToken) return;

    const isMine =
      seat.status === 'LOCKED' &&
      seat.lockedBySession === session.sessionId &&
      seat.lockExpiresAt !== null &&
      new Date(seat.lockExpiresAt).getTime() > Date.now();

    setBusySeatIds((prev) => new Set(prev).add(seat.id));

    try {
      if (isMine) {
        const res = await unlockSeat(
          selectedTrip.id,
          seat.id,
          session.sessionToken,
        );
        setSeats(res.seats);
      } else {
        const res = await lockSeat(
          selectedTrip.id,
          seat.id,
          session.sessionToken,
        );
        setSeats(res.seats);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Este asiento ya fue seleccionado por otro usuario.';

      if (msg.toLowerCase().includes('firma de sesión')) {
        clearSignedSession();
        getOrIssueSignedSession().then(setSession).catch(() => {});
      }

      pushToast({
        type: 'error',
        title: 'Asiento no disponible',
        description: msg,
      });

      fetchTripDetail(selectedTrip.id)
        .then((fresh) => setSeats(fresh.seats))
        .catch(() => {});
    } finally {
      setBusySeatIds((prev) => {
        const next = new Set(prev);
        next.delete(seat.id);
        return next;
      });
    }
  };

  const handleReleaseAll = async () => {
    if (!selectedTrip || !session?.sessionToken) return;
    try {
      const res = await releaseAllTripLocks(
        selectedTrip.id,
        session.sessionToken,
      );
      setSeats(res.seats);
      pushToast({
        type: 'info',
        title: 'Selección liberada',
        description: 'Los asientos quedaron disponibles para otros clientes.',
      });
    } catch {
      // Ignore release errors
    }
  };

  const handleSubmitBooking = async (form: {
    passengerName: string;
    passengerEmail: string;
    passengerPhone: string;
    identityDocument: File | null;
  }) => {
    if (!selectedTrip || !session?.sessionToken || mySelectedSeats.length === 0)
      return;

    setSubmitting(true);
    try {
      const booking = await createBooking({
        tripId: selectedTrip.id,
        seatIds: mySelectedSeats.map((s) => s.id),
        sessionToken: session.sessionToken,
        passengerName: form.passengerName,
        passengerEmail: form.passengerEmail,
        passengerPhone: form.passengerPhone,
        identityDocument: form.identityDocument,
      });

      saveRecentBooking(booking.bookingCode, booking.passengerEmail);
      setConfirmedBooking(booking);

      pushToast({
        type: 'success',
        title: `¡Boleto ${booking.bookingCode} emitido!`,
        description: booking.identityVerifiedUploaded
          ? 'Compra confirmada y documento validado en almacenamiento seguro.'
          : 'Compra confirmada con éxito.',
      });

      const [freshTrip, freshRoutes] = await Promise.all([
        fetchTripDetail(selectedTrip.id),
        fetchRoutes(false, 1, 30),
      ]);
      setSelectedTrip(freshTrip);
      setSeats(freshTrip.seats);
      setRoutes(freshRoutes.data);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'No se pudo completar la compra',
        description:
          err instanceof Error ? err.message : 'Intenta nuevamente.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToCheckout = () => {
    document
      .getElementById('checkout-panel')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <Navbar wsConnected={wsConnected} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-10 lg:px-8 lg:py-10 2xl:max-w-[1440px]">
        <RouteSelector
          routes={routes}
          selectedTripId={selectedTrip?.id ?? null}
          onSelectTrip={handleSelectTrip}
          loading={loadingRoutes}
        />

        <div ref={seatMapSectionRef} className="mt-8 scroll-mt-20 sm:mt-10">
          {loadingTrip ? (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-hairline bg-white px-4 text-center shadow-subtle sm:h-72 sm:rounded-3xl">
              <div className="flex items-center gap-3 text-sm font-semibold text-slate">
                <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-accent" />
                <span>Sincronizando mapa de asientos en tiempo real...</span>
              </div>
            </div>
          ) : selectedTrip ? (
            <div className="animate-fade-up space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (session?.sessionToken) {
                      releaseAllTripLocks(
                        selectedTrip.id,
                        session.sessionToken,
                      ).catch(() => {});
                    }
                    activeTripIdRef.current = null;
                    setSelectedTrip(null);
                    setSeats([]);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate transition-colors hover:text-ink"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Cerrar mapa de salida
                </button>
                <span className="font-mono text-[11px] text-slate">
                  Sesión firmada:{' '}
                  <strong className="text-ink">
                    {session?.sessionId.slice(0, 12) || '…'}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.95fr)] lg:items-start">
                <BusSeatMap
                  trip={selectedTrip}
                  seats={seats}
                  sessionId={session?.sessionId || ''}
                  busySeatIds={busySeatIds}
                  onToggleSeat={handleToggleSeat}
                />

                <CheckoutPanel
                  trip={selectedTrip}
                  selectedSeats={mySelectedSeats}
                  onRemoveSeat={handleToggleSeat}
                  onReleaseAll={handleReleaseAll}
                  onSubmitBooking={handleSubmitBooking}
                  submitting={submitting}
                />
              </div>
            </div>
          ) : null}
        </div>
      </main>

      {selectedTrip && mySelectedSeats.length > 0 && (
        <div className="fixed inset-x-3 bottom-[4.5rem] z-30 md:bottom-4 lg:hidden">
          <button
            type="button"
            onClick={scrollToCheckout}
            className="animate-fade-up flex w-full items-center justify-between rounded-2xl bg-ink px-4 py-3 text-left text-white shadow-elevated transition-transform active:scale-[0.99]"
          >
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/70">
                {mySelectedSeats.length}{' '}
                {mySelectedSeats.length === 1 ? 'asiento' : 'asientos'}:{' '}
                {mySelectedSeats.map((s) => s.seatNumber).join(', ')}
              </p>
              <p className="font-mono text-base font-extrabold">
                {formatCurrencyMXN(mySelectedSeats.length * selectedTrip.price)}{' '}
                <span className="text-xs font-medium text-white/70">MXN</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-bold text-white">
              Ir al pago
              <ArrowDown className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      )}

      <footer className="mt-8 border-t border-hairline bg-white py-6 pb-24 md:mt-12 md:pb-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate sm:flex-row sm:px-6 sm:text-left lg:px-8 2xl:max-w-[1440px]">
          <p className="font-medium text-ink">
            Chihuahueños S.A. de C.V. · Transporte Interestatal de Primera Clase
          </p>
          <p className="font-mono text-[11px]">
            NestJS + Next.js 14 · Redis WS + S3 + RBAC
          </p>
        </div>
      </footer>

      <BoardingPassModal
        booking={confirmedBooking}
        onClose={() => setConfirmedBooking(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
