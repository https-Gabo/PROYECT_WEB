'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  ArrowRight,
  Clock,
  Trash2,
  Power,
  CalendarPlus,
  Loader2,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  Receipt,
  Lock,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type {
  BookingItem,
  BusLayoutItem,
  PaginatedMeta,
  RouteItem,
  ToastMessage,
} from '@/types';
import {
  adminLogin,
  createRoute,
  createTrip,
  deleteRoute,
  fetchAllBookings,
  fetchBusLayouts,
  fetchRoutes,
  resolveIdentityDocumentUrl,
  toggleRouteStatus,
  verifyAdminSession,
} from '@/lib/api';
import { clearAdminToken, getAdminToken, setAdminToken } from '@/lib/session';
import {
  formatCurrencyMXN,
  formatDepartureDate,
  formatDepartureTime,
  formatDuration,
} from '@/lib/format';
import { Navbar } from './Navbar';
import { ToastContainer } from './ToastContainer';

export function AdminRoutesView() {
  const [adminToken, setTokenState] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loginEmail, setLoginEmail] = useState('admin@chihuahuenos.mx');
  const [loginPassword, setLoginPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [layouts, setLayouts] = useState<BusLayoutItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingsMeta, setBookingsMeta] = useState<PaginatedMeta>({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(false);
  const [submittingRoute, setSubmittingRoute] = useState(false);
  const [addingTripRouteId, setAddingTripRouteId] = useState<string | null>(
    null,
  );
  const [newTripDateTime, setNewTripDateTime] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [originState, setOriginState] = useState('');
  const [originCode, setOriginCode] = useState('');
  const [destinationState, setDestinationState] = useState('');
  const [destinationCode, setDestinationCode] = useState('');
  const [basePrice, setBasePrice] = useState('950');
  const [durationMinutes, setDurationMinutes] = useState('360');
  const [serviceClass, setServiceClass] = useState('Ejecutivo Plus');
  const [busLayoutId, setBusLayoutId] = useState('');
  const [description, setDescription] = useState('');
  const [hoursInput, setHoursInput] = useState('08:00, 14:30, 21:00');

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

  // Verify existing JWT in sessionStorage on mount
  useEffect(() => {
    const existing = getAdminToken();
    if (!existing) {
      setCheckingAuth(false);
      return;
    }
    verifyAdminSession(existing)
      .then(() => setTokenState(existing))
      .catch(() => {
        clearAdminToken();
        setTokenState(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  const loadData = useCallback(
    async (token: string, bookingsPage = 1) => {
      setLoading(true);
      try {
        const [routesRes, layoutsData, bookingsRes] = await Promise.all([
          fetchRoutes(true, 1, 50),
          fetchBusLayouts(),
          fetchAllBookings(token, bookingsPage, 10),
        ]);
        setRoutes(routesRes.data);
        setLayouts(layoutsData);
        if (!busLayoutId && layoutsData.length > 0) {
          setBusLayoutId(layoutsData[0].id);
        }
        setBookings(bookingsRes.data);
        setBookingsMeta(bookingsRes.meta);
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Error cargando datos',
          description:
            err instanceof Error
              ? err.message
              : 'Verifica tu sesión administrativa.',
        });
      } finally {
        setLoading(false);
      }
    },
    [busLayoutId, pushToast],
  );

  useEffect(() => {
    if (adminToken) {
      loadData(adminToken, 1);
    }
  }, [adminToken, loadData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const res = await adminLogin(loginEmail, loginPassword);
      setAdminToken(res.accessToken);
      setTokenState(res.accessToken);
      setLoginPassword('');
      pushToast({
        type: 'success',
        title: 'Sesión administrativa iniciada',
        description: `Bienvenido, ${res.user.email}`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Acceso denegado',
        description:
          err instanceof Error ? err.message : 'Credenciales incorrectas.',
      });
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    setTokenState(null);
    setRoutes([]);
    setBookings([]);
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSubmittingRoute(true);

    try {
      const departureHours = hoursInput
        .split(',')
        .map((h) => h.trim())
        .filter((h) => /^([01]\d|2[0-3]):([0-5]\d)$/.test(h));

      const created = await createRoute(
        {
          originState,
          originCode: originCode || originState.slice(0, 3).toUpperCase(),
          destinationState,
          destinationCode:
            destinationCode || destinationState.slice(0, 3).toUpperCase(),
          basePrice: Number(basePrice),
          durationMinutes: Number(durationMinutes),
          serviceClass,
          busLayoutId: busLayoutId || undefined,
          description: description || undefined,
          departureHours:
            departureHours.length > 0
              ? departureHours
              : ['08:00', '14:30', '21:00'],
        },
        adminToken,
      );

      pushToast({
        type: 'success',
        title: `Ruta ${created.originState} — ${created.destinationState} agregada`,
        description: 'Se generaron automáticamente sus salidas y plazas.',
      });

      setOriginState('');
      setOriginCode('');
      setDestinationState('');
      setDestinationCode('');
      setDescription('');
      await loadData(adminToken, bookingsMeta.page);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'No se pudo crear la ruta',
        description:
          err instanceof Error ? err.message : 'Revisa los datos ingresados.',
      });
    } finally {
      setSubmittingRoute(false);
    }
  };

  const handleToggleRoute = async (route: RouteItem) => {
    if (!adminToken) return;
    try {
      await toggleRouteStatus(route.id, adminToken);
      pushToast({
        type: 'info',
        title: route.isActive ? 'Ruta desactivada' : 'Ruta activada',
        description: `${route.originState} — ${route.destinationState}`,
      });
      await loadData(adminToken, bookingsMeta.page);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Error actualizando ruta',
        description: err instanceof Error ? err.message : 'Intenta nuevamente.',
      });
    }
  };

  const handleDeleteRoute = async (route: RouteItem) => {
    if (!adminToken) return;
    try {
      await deleteRoute(route.id, adminToken);
      pushToast({
        type: 'success',
        title: 'Ruta eliminada',
        description: `${route.originState} — ${route.destinationState}`,
      });
      await loadData(adminToken, bookingsMeta.page);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'No se pudo eliminar',
        description: err instanceof Error ? err.message : 'Intenta nuevamente.',
      });
    }
  };

  const handleAddTrip = async (routeId: string) => {
    if (!adminToken || !newTripDateTime) return;
    try {
      await createTrip(
        {
          routeId,
          departureTime: new Date(newTripDateTime).toISOString(),
        },
        adminToken,
      );
      pushToast({
        type: 'success',
        title: 'Nueva salida programada',
        description: 'Asientos habilitados para compra inmediata.',
      });
      setAddingTripRouteId(null);
      setNewTripDateTime('');
      await loadData(adminToken, bookingsMeta.page);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'No se pudo agregar la salida',
        description: err instanceof Error ? err.message : 'Verifica la fecha.',
      });
    }
  };

  return (
    <>
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-6 pb-24 sm:space-y-10 sm:px-6 sm:py-8 md:pb-10 lg:px-8 lg:py-10 2xl:max-w-[1440px]">
        {checkingAuth ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : !adminToken ? (
          <section className="mx-auto max-w-md py-6 sm:py-12">
            <div className="rounded-3xl border border-hairline bg-white p-6 shadow-elevated sm:p-8">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white">
                <Lock className="h-5 w-5 text-accent" />
              </div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink">
                Acceso administrativo
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-slate">
                La gestión de rutas, salidas y auditoría de documentos de
                identidad está protegida mediante RBAC y JWT.
              </p>

              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-ink">
                    Correo administrador
                  </span>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-ink">
                    Contraseña
                  </span>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                  />
                </label>

                <button
                  type="submit"
                  disabled={loggingIn}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white shadow-accent transition-all hover:bg-accent-hover disabled:opacity-60"
                >
                  {loggingIn ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Verificando...</span>
                    </>
                  ) : (
                    <span>Iniciar sesión</span>
                  )}
                </button>
              </form>
            </div>
          </section>
        ) : (
          <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                  Sesión RBAC · ADMIN JWT
                </span>
                <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  Gestión de rutas y verificaciones
                </h1>
                <p className="text-sm text-slate">
                  Administra rutas interestatales, layouts de cabina, horarios y
                  documentos de identidad cifrados en Object Storage (S3/MinIO).
                </p>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex w-fit items-center gap-2 rounded-xl border border-hairline bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-canvas"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Cerrar sesión</span>
              </button>
            </div>

            <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)] lg:items-start">
              <form
                onSubmit={handleCreateRoute}
                className="min-w-0 rounded-2xl border border-hairline bg-white p-4 shadow-subtle sm:rounded-3xl sm:p-6"
              >
                <div className="flex items-center justify-between gap-3 border-b border-hairline pb-4">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-ink">
                      Añadir nueva ruta interestatal
                    </h2>
                    <p className="text-xs text-slate">
                      Disponible de inmediato en el catálogo de compra.
                    </p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Plus className="h-4 w-4" />
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Estado de origen
                    </span>
                    <input
                      type="text"
                      required
                      value={originState}
                      onChange={(e) => {
                        setOriginState(e.target.value);
                        if (!originCode && e.target.value.length >= 3) {
                          setOriginCode(
                            e.target.value.slice(0, 3).toUpperCase(),
                          );
                        }
                      }}
                      placeholder="Ej. Jalisco"
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Código origen
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={5}
                      value={originCode}
                      onChange={(e) =>
                        setOriginCode(e.target.value.toUpperCase())
                      }
                      placeholder="GDL"
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 font-mono text-base uppercase text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Estado de destino
                    </span>
                    <input
                      type="text"
                      required
                      value={destinationState}
                      onChange={(e) => {
                        setDestinationState(e.target.value);
                        if (!destinationCode && e.target.value.length >= 3) {
                          setDestinationCode(
                            e.target.value.slice(0, 3).toUpperCase(),
                          );
                        }
                      }}
                      placeholder="Ej. Querétaro"
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Código destino
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={5}
                      value={destinationCode}
                      onChange={(e) =>
                        setDestinationCode(e.target.value.toUpperCase())
                      }
                      placeholder="QRO"
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 font-mono text-base uppercase text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Tarifa base (MXN)
                    </span>
                    <input
                      type="number"
                      required
                      min={50}
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 font-mono text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Duración estimada (min)
                    </span>
                    <input
                      type="number"
                      required
                      min={30}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(e.target.value)}
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 font-mono text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Configuración de cabina
                    </span>
                    <select
                      value={busLayoutId}
                      onChange={(e) => setBusLayoutId(e.target.value)}
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    >
                      {layouts.map((layout) => (
                        <option key={layout.id} value={layout.id}>
                          {layout.name} ({layout.totalSeats} plazas)
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Clase de servicio
                    </span>
                    <select
                      value={serviceClass}
                      onChange={(e) => setServiceClass(e.target.value)}
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    >
                      <option value="Ejecutivo Plus">Ejecutivo Plus</option>
                      <option value="Diamante Nocturno">
                        Diamante Nocturno
                      </option>
                      <option value="Gran Confort">Gran Confort</option>
                      <option value="Panorámico Express">
                        Panorámico Express
                      </option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Horarios diarios (HH:MM)
                    </span>
                    <input
                      type="text"
                      value={hoursInput}
                      onChange={(e) => setHoursInput(e.target.value)}
                      placeholder="08:00, 14:30, 21:00"
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 font-mono text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink">
                      Descripción breve
                    </span>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Servicio directo sin escalas..."
                      className="w-full rounded-xl border border-hairline bg-canvas/40 px-3.5 py-2.5 text-base text-ink focus:border-ink focus:bg-white focus:outline-none focus:ring-4 focus:ring-ink/5 sm:text-sm"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submittingRoute}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white shadow-accent transition-all hover:bg-accent-hover disabled:opacity-60 sm:w-auto"
                >
                  {submittingRoute ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Creando ruta...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>Publicar nueva ruta</span>
                    </>
                  )}
                </button>
              </form>

              <div className="min-w-0 space-y-3 rounded-2xl border border-hairline bg-ink p-5 text-white shadow-elevated sm:rounded-3xl sm:p-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/60">
                  Vista previa en catálogo
                </p>
                <div className="rounded-2xl bg-white p-4 text-ink sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[11px] font-semibold">
                        {originCode || 'ORI'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-accent" />
                      <span className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[11px] font-semibold">
                        {destinationCode || 'DES'}
                      </span>
                    </div>
                    <span className="font-mono text-lg font-bold">
                      {formatCurrencyMXN(Number(basePrice) || 0)}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold">
                    {originState || 'Estado origen'} —{' '}
                    {destinationState || 'Estado destino'}
                  </h3>

                  <p className="mt-1 text-xs text-slate">
                    {description ||
                      'Servicio directo de primera clase con bloqueo concurrente en tiempo real.'}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDuration(Number(durationMinutes) || 0)}
                    </span>
                    <span className="rounded-full border border-hairline px-2 py-0.5 text-[10px] font-medium">
                      {serviceClass}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-lg font-bold tracking-tight text-ink sm:text-xl">
                Rutas registradas ({routes.length})
              </h2>

              {loading ? (
                <div className="h-40 animate-pulse rounded-2xl bg-white" />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {routes.map((route) => (
                    <div
                      key={route.id}
                      className={`min-w-0 rounded-2xl border bg-white p-4 shadow-subtle transition-opacity sm:p-5 ${
                        route.isActive
                          ? 'border-hairline'
                          : 'border-dashed border-hairline opacity-65'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-ink">
                              {route.originCode} → {route.destinationCode}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                route.isActive
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-canvas text-slate'
                              }`}
                            >
                              {route.isActive ? 'ACTIVA' : 'INACTIVA'}
                            </span>
                            {route.busLayout && (
                              <span className="rounded-full bg-canvas px-2 py-0.5 font-mono text-[10px] text-slate">
                                {route.busLayout.totalSeats} plazas
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 break-words text-sm font-bold text-ink sm:text-base">
                            {route.originState} — {route.destinationState}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate">
                            {formatCurrencyMXN(route.basePrice)} MXN ·{' '}
                            {formatDuration(route.durationMinutes)} ·{' '}
                            {route.trips.length} salidas futuras
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setAddingTripRouteId(
                                addingTripRouteId === route.id
                                  ? null
                                  : route.id,
                              )
                            }
                            title="Agregar salida"
                            className="rounded-xl border border-hairline p-2 text-ink transition-colors hover:border-ink hover:bg-canvas"
                          >
                            <CalendarPlus className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleRoute(route)}
                            title={
                              route.isActive
                                ? 'Desactivar ruta'
                                : 'Activar ruta'
                            }
                            className="rounded-xl border border-hairline p-2 text-slate transition-colors hover:border-ink hover:text-ink"
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoute(route)}
                            title="Eliminar ruta"
                            className="rounded-xl border border-hairline p-2 text-slate transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {addingTripRouteId === route.id && (
                        <div className="animate-fade-up mt-4 flex flex-col gap-2 rounded-xl border border-hairline bg-canvas/70 p-3 sm:flex-row sm:items-center">
                          <input
                            type="datetime-local"
                            value={newTripDateTime}
                            onChange={(e) => setNewTripDateTime(e.target.value)}
                            className="w-full flex-1 rounded-lg border border-hairline bg-white px-3 py-2 text-base text-ink focus:border-ink focus:outline-none sm:py-1.5 sm:text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddTrip(route.id)}
                            className="rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent sm:py-1.5"
                          >
                            Añadir salida
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 shrink-0 text-accent" />
                  <h2 className="text-lg font-bold tracking-tight text-ink sm:text-xl">
                    Compras recientes y verificación ({bookingsMeta.total})
                  </h2>
                </div>

                {bookingsMeta.totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={bookingsMeta.page <= 1}
                      onClick={() => loadData(adminToken, bookingsMeta.page - 1)}
                      className="rounded-xl border border-hairline bg-white p-1.5 text-ink disabled:opacity-40"
                      aria-label="Página anterior"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="font-mono text-xs text-slate">
                      {bookingsMeta.page} / {bookingsMeta.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={bookingsMeta.page >= bookingsMeta.totalPages}
                      onClick={() => loadData(adminToken, bookingsMeta.page + 1)}
                      className="rounded-xl border border-hairline bg-white p-1.5 text-ink disabled:opacity-40"
                      aria-label="Página siguiente"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {bookings.length === 0 ? (
                <div className="rounded-2xl border border-hairline bg-white px-6 py-12 text-center text-sm text-slate shadow-subtle sm:rounded-3xl">
                  Aún no hay boletos vendidos.
                </div>
              ) : (
                <>
                  <div className="space-y-3 md:hidden">
                    {bookings.map((booking) => {
                      const docUrl = resolveIdentityDocumentUrl(booking);
                      return (
                        <div
                          key={booking.id}
                          className="rounded-2xl border border-hairline bg-white p-4 shadow-subtle"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="rounded-md bg-accent-soft px-2 py-0.5 font-mono text-xs font-bold text-accent">
                                {booking.bookingCode}
                              </span>
                              <p className="mt-1.5 text-sm font-bold text-ink">
                                {booking.passengerName}
                              </p>
                              <p className="break-all text-[11px] text-slate">
                                {booking.passengerEmail}
                              </p>
                            </div>
                            <span className="font-mono text-base font-extrabold text-ink">
                              {formatCurrencyMXN(booking.totalAmount)}
                            </span>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-xs">
                            <div>
                              <p className="font-semibold text-ink">
                                {booking.trip.route.originCode} →{' '}
                                {booking.trip.route.destinationCode}
                              </p>
                              <p className="text-[11px] capitalize text-slate">
                                {formatDepartureDate(
                                  booking.trip.departureTime,
                                )}{' '}
                                ·{' '}
                                {formatDepartureTime(
                                  booking.trip.departureTime,
                                )}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {booking.seats.map((s) => (
                                <span
                                  key={s.id}
                                  className="rounded-md bg-ink px-2 py-0.5 font-mono text-[10px] font-bold text-white"
                                >
                                  {s.seatNumber}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="mt-3 border-t border-hairline pt-3">
                            {docUrl ? (
                              <a
                                href={docUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
                              >
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                                <span className="max-w-[180px] truncate">
                                  {booking.identityDocOriginalName || 'Ver ID'}
                                </span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-slate">
                                <CheckCircle2 className="h-3.5 w-3.5 text-slate/40" />
                                Sin documento adjunto
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="hidden overflow-hidden rounded-3xl border border-hairline bg-white shadow-subtle md:block">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-hairline bg-canvas/70 font-mono text-[10px] uppercase tracking-wider text-slate">
                          <tr>
                            <th className="px-5 py-3.5">Folio</th>
                            <th className="px-5 py-3.5">Pasajero</th>
                            <th className="px-5 py-3.5">Ruta y salida</th>
                            <th className="px-5 py-3.5">Asientos</th>
                            <th className="px-5 py-3.5">Total</th>
                            <th className="px-5 py-3.5">Identidad (S3)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-hairline">
                          {bookings.map((booking) => {
                            const docUrl = resolveIdentityDocumentUrl(booking);
                            return (
                              <tr
                                key={booking.id}
                                className="transition-colors hover:bg-canvas/40"
                              >
                                <td className="px-5 py-3.5 font-mono font-bold text-ink">
                                  {booking.bookingCode}
                                </td>
                                <td className="px-5 py-3.5">
                                  <p className="font-semibold text-ink">
                                    {booking.passengerName}
                                  </p>
                                  <p className="text-[11px] text-slate">
                                    {booking.passengerEmail}
                                  </p>
                                </td>
                                <td className="px-5 py-3.5">
                                  <p className="font-semibold text-ink">
                                    {booking.trip.route.originCode} →{' '}
                                    {booking.trip.route.destinationCode}
                                  </p>
                                  <p className="text-[11px] capitalize text-slate">
                                    {formatDepartureDate(
                                      booking.trip.departureTime,
                                    )}{' '}
                                    ·{' '}
                                    {formatDepartureTime(
                                      booking.trip.departureTime,
                                    )}
                                  </p>
                                </td>
                                <td className="px-5 py-3.5">
                                  <div className="flex flex-wrap gap-1">
                                    {booking.seats.map((s) => (
                                      <span
                                        key={s.id}
                                        className="rounded-md bg-ink px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                                      >
                                        {s.seatNumber}
                                      </span>
                                    ))}
                                  </div>
                                </td>
                                <td className="px-5 py-3.5 font-mono font-bold text-ink">
                                  {formatCurrencyMXN(booking.totalAmount)}
                                </td>
                                <td className="px-5 py-3.5">
                                  {docUrl ? (
                                    <a
                                      href={docUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                                    >
                                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                                      <span className="max-w-[140px] truncate">
                                        {booking.identityDocOriginalName ||
                                          'Ver ID'}
                                      </span>
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-slate">
                                      <CheckCircle2 className="h-3.5 w-3.5 text-slate/40" />
                                      No adjuntado
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </main>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
