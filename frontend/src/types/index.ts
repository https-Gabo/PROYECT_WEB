export type SeatStatus = 'AVAILABLE' | 'LOCKED' | 'SOLD';

export interface BusLayoutItem {
  id: string;
  name: string;
  rows: number;
  columns: string[];
  aisleAfterIndex: number;
  totalSeats: number;
}

export interface PaginatedMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginatedMeta;
}

export interface TripSummary {
  id: string;
  routeId: string;
  departureTime: string;
  busUnit: string;
  totalSeats: number;
  price: number;
  availableSeats: number;
  lockedSeats: number;
  soldSeats: number;
}

export interface RouteItem {
  id: string;
  originState: string;
  originCode: string;
  destinationState: string;
  destinationCode: string;
  basePrice: number;
  durationMinutes: number;
  distanceKm: number;
  serviceClass: string;
  description: string | null;
  isActive: boolean;
  busLayoutId: string | null;
  busLayout?: BusLayoutItem | null;
  trips: TripSummary[];
  createdAt: string;
}

export interface SeatItem {
  id: string;
  tripId: string;
  seatNumber: string;
  rowNumber: number;
  columnLetter: string;
  status: SeatStatus;
  lockedBySession: string | null;
  lockExpiresAt: string | null;
  bookingId: string | null;
}

export interface TripDetail {
  id: string;
  routeId: string;
  departureTime: string;
  busUnit: string;
  totalSeats: number;
  price: number;
  route: RouteItem;
  seats: SeatItem[];
}

export interface BookingItem {
  id: string;
  bookingCode: string;
  tripId: string;
  passengerName: string;
  passengerEmail: string;
  passengerPhone: string;
  totalAmount: number;
  sessionId: string;
  identityDocPath: string | null;
  identityDocOriginalName: string | null;
  identityDocMimeType: string | null;
  identityVerifiedUploaded: boolean;
  identityDocumentUrl: string | null;
  createdAt: string;
  trip: {
    id: string;
    departureTime: string;
    busUnit: string;
    price: number;
    route: RouteItem;
  };
  seats: SeatItem[];
}

export interface SeatUpdateEvent {
  tripId: string;
  seats: SeatItem[];
  event?: {
    type: 'LOCKED' | 'UNLOCKED' | 'SOLD' | 'EXPIRED';
    seatNumbers: string[];
    actorSessionId?: string;
  };
}

export interface ToastMessage {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  description?: string;
}

export interface SignedSession {
  sessionId: string;
  sessionToken: string;
}

export interface RecentBookingEntry {
  code: string;
  email: string;
}
