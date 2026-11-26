import type {
  BookingItem,
  BusLayoutItem,
  PaginatedResponse,
  RouteItem,
  SeatItem,
  SignedSession,
  TripDetail,
} from '@/types';

/**
 * Defaults to same-origin relative paths ('') so requests flow seamlessly through
 * Nginx reverse proxy on any device/domain/HTTPS without hardcoding ports.
 */
const CONFIGURED_API_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(
  /\/$/,
  '',
);

const CONFIGURED_WS_URL = (
  process.env.NEXT_PUBLIC_WS_URL || CONFIGURED_API_URL
).replace(/\/$/, '');

export function getApiBaseUrl(): string {
  return CONFIGURED_API_URL;
}

export function getWsBaseUrl(): string {
  return CONFIGURED_WS_URL;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = 'Ocurrió un error al comunicarse con el servidor.';
    try {
      const body = await res.json();
      if (Array.isArray(body.message)) {
        message = body.message.join('. ');
      } else if (typeof body.message === 'string') {
        message = body.message;
      }
    } catch {
      // Keep default error message
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function createSignedSession(): Promise<SignedSession> {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/session`, {
    method: 'POST',
    cache: 'no-store',
  });
  return handleResponse<SignedSession>(res);
}

export async function adminLogin(
  email: string,
  password: string,
): Promise<{ accessToken: string; user: { email: string; role: 'ADMIN' } }> {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handleResponse(res);
}

export async function verifyAdminSession(
  token: string,
): Promise<{ user: { email: string; role: 'ADMIN' } }> {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  return handleResponse(res);
}

export async function fetchBusLayouts(): Promise<BusLayoutItem[]> {
  const res = await fetch(`${getApiBaseUrl()}/api/routes/layouts`, {
    cache: 'no-store',
  });
  return handleResponse<BusLayoutItem[]>(res);
}

export async function fetchRoutes(
  includeInactive = false,
  page = 1,
  limit = 20,
): Promise<PaginatedResponse<RouteItem>> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (includeInactive) params.set('includeInactive', 'true');

  const res = await fetch(`${getApiBaseUrl()}/api/routes?${params.toString()}`, {
    cache: 'no-store',
  });
  return handleResponse<PaginatedResponse<RouteItem>>(res);
}

export async function createRoute(
  payload: {
    originState: string;
    originCode: string;
    destinationState: string;
    destinationCode: string;
    basePrice: number;
    durationMinutes: number;
    distanceKm?: number;
    serviceClass?: string;
    description?: string;
    busLayoutId?: string;
    departureHours?: string[];
  },
  adminToken: string,
): Promise<RouteItem> {
  const res = await fetch(`${getApiBaseUrl()}/api/routes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(payload),
  });
  return handleResponse<RouteItem>(res);
}

export async function toggleRouteStatus(
  routeId: string,
  adminToken: string,
): Promise<RouteItem> {
  const res = await fetch(`${getApiBaseUrl()}/api/routes/${routeId}/toggle`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  return handleResponse<RouteItem>(res);
}

export async function deleteRoute(
  routeId: string,
  adminToken: string,
): Promise<{ deleted: boolean }> {
  const res = await fetch(`${getApiBaseUrl()}/api/routes/${routeId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  return handleResponse<{ deleted: boolean }>(res);
}

export async function createTrip(
  payload: {
    routeId: string;
    departureTime: string;
    busUnit?: string;
    price?: number;
  },
  adminToken: string,
): Promise<TripDetail> {
  const res = await fetch(`${getApiBaseUrl()}/api/trips`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(payload),
  });
  return handleResponse<TripDetail>(res);
}

export async function fetchTripDetail(
  tripId: string,
  signal?: AbortSignal,
): Promise<TripDetail> {
  const res = await fetch(`${getApiBaseUrl()}/api/trips/${tripId}`, {
    cache: 'no-store',
    signal,
  });
  return handleResponse<TripDetail>(res);
}

export async function lockSeat(
  tripId: string,
  seatId: string,
  sessionToken: string,
): Promise<{ seat: SeatItem; seats: SeatItem[]; lockExpiresAt: string }> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/trips/${tripId}/seats/${seatId}/lock`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionToken }),
    },
  );
  return handleResponse(res);
}

export async function unlockSeat(
  tripId: string,
  seatId: string,
  sessionToken: string,
): Promise<{ seats: SeatItem[] }> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/trips/${tripId}/seats/${seatId}/unlock`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionToken }),
    },
  );
  return handleResponse(res);
}

export async function releaseAllTripLocks(
  tripId: string,
  sessionToken: string,
): Promise<{ seats: SeatItem[] }> {
  const res = await fetch(`${getApiBaseUrl()}/api/trips/${tripId}/seats/locks`, {
    method: 'DELETE',
    headers: {
      'x-session-token': sessionToken,
    },
  });
  return handleResponse(res);
}

export async function createBooking(payload: {
  tripId: string;
  seatIds: string[];
  sessionToken: string;
  passengerName: string;
  passengerEmail: string;
  passengerPhone: string;
  identityDocument?: File | null;
}): Promise<BookingItem> {
  const formData = new FormData();
  formData.append('tripId', payload.tripId);
  formData.append('seatIds', JSON.stringify(payload.seatIds));
  formData.append('sessionToken', payload.sessionToken);
  formData.append('passengerName', payload.passengerName);
  formData.append('passengerEmail', payload.passengerEmail);
  formData.append('passengerPhone', payload.passengerPhone);

  if (payload.identityDocument) {
    formData.append('identityDocument', payload.identityDocument);
  }

  const res = await fetch(`${getApiBaseUrl()}/api/bookings`, {
    method: 'POST',
    body: formData,
  });
  return handleResponse<BookingItem>(res);
}

export async function fetchAllBookings(
  adminToken: string,
  page = 1,
  limit = 15,
): Promise<PaginatedResponse<BookingItem>> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  const res = await fetch(
    `${getApiBaseUrl()}/api/bookings?${params.toString()}`,
    {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${adminToken}` },
    },
  );
  return handleResponse<PaginatedResponse<BookingItem>>(res);
}

export async function fetchBookingByCode(
  code: string,
  email: string,
): Promise<BookingItem> {
  const params = new URLSearchParams({ email: email.trim().toLowerCase() });
  const res = await fetch(
    `${getApiBaseUrl()}/api/bookings/code/${encodeURIComponent(code.trim().toUpperCase())}?${params.toString()}`,
    { cache: 'no-store' },
  );
  return handleResponse<BookingItem>(res);
}

export function resolveIdentityDocumentUrl(booking: BookingItem): string | null {
  if (!booking.identityVerifiedUploaded || !booking.identityDocumentUrl) {
    return null;
  }
  if (booking.identityDocumentUrl.startsWith('http')) {
    return booking.identityDocumentUrl;
  }
  return `${getApiBaseUrl()}${booking.identityDocumentUrl}`;
}
