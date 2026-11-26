import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { randomBytes, randomUUID } from 'crypto';
import { Readable } from 'stream';
import { Booking } from './booking.entity';
import { Trip } from '../trips/trip.entity';
import { Seat, SeatStatus } from '../trips/seat.entity';
import { CreateBookingDto } from './dto/create-booking.dto';
import { SeatsService } from '../seats/seats.service';
import { SessionTokenService } from '../auth/session-token.service';
import { S3StorageService } from '../storage/s3-storage.service';
import { detectAndValidateIdentityFile } from '../common/utils/magic-bytes.util';

export type BookingResponse = Booking & {
  identityDocumentUrl: string | null;
};

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingsRepo: Repository<Booking>,
    private readonly dataSource: DataSource,
    private readonly seatsService: SeatsService,
    private readonly sessionTokenService: SessionTokenService,
    private readonly s3Storage: S3StorageService,
  ) {}

  async create(
    dto: CreateBookingDto,
    identityFile?: Express.Multer.File,
  ): Promise<BookingResponse> {
    const sessionId = this.sessionTokenService.verifySessionToken(
      dto.sessionToken,
    );
    const uniqueSeatIds = Array.from(new Set(dto.seatIds));
    const now = new Date();

    // Validate real binary magic bytes BEFORE touching DB or object storage
    let uploadedKey: string | null = null;
    let verifiedMimeType: string | null = null;
    let originalName: string | null = null;

    if (identityFile) {
      const detected = detectAndValidateIdentityFile(identityFile.buffer);
      uploadedKey = `identities/id-${randomUUID()}${detected.extension}`;
      verifiedMimeType = detected.mimeType;
      originalName = identityFile.originalname;

      await this.s3Storage.uploadObject({
        key: uploadedKey,
        body: identityFile.buffer,
        contentType: detected.mimeType,
        originalName,
      });
    }

    try {
      const { savedBooking, soldSeatNumbers } =
        await this.executeBookingWithCodeRetry(
          dto,
          sessionId,
          uniqueSeatIds,
          now,
          uploadedKey,
          originalName,
          verifiedMimeType,
        );

      const updatedSeats = await this.seatsService.getTripSeats(dto.tripId);
      this.seatsService.emitTripUpdate({
        tripId: dto.tripId,
        seats: updatedSeats,
        event: {
          type: 'SOLD',
          seatNumbers: soldSeatNumbers,
          actorSessionId: sessionId,
        },
      });

      return this.findOneById(savedBooking.id);
    } catch (error) {
      if (uploadedKey) {
        await this.s3Storage.deleteObject(uploadedKey).catch(() => {});
      }
      throw error;
    }
  }

  private async executeBookingWithCodeRetry(
    dto: CreateBookingDto,
    sessionId: string,
    uniqueSeatIds: string[],
    now: Date,
    uploadedKey: string | null,
    originalName: string | null,
    verifiedMimeType: string | null,
  ): Promise<{ savedBooking: Booking; soldSeatNumbers: string[] }> {
    const maxAttempts = 5;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await this.dataSource.transaction(async (manager) => {
          const trip = await manager.findOne(Trip, {
            where: { id: dto.tripId },
            relations: ['route'],
          });

          if (!trip) {
            throw new NotFoundException('La salida seleccionada no existe.');
          }

          const seats = await manager
            .createQueryBuilder(Seat, 'seat')
            .setLock('pessimistic_write')
            .where('seat.tripId = :tripId', { tripId: dto.tripId })
            .andWhere('seat.id IN (:...seatIds)', { seatIds: uniqueSeatIds })
            .orderBy('seat.rowNumber', 'ASC')
            .addOrderBy('seat.columnLetter', 'ASC')
            .getMany();

          if (seats.length !== uniqueSeatIds.length) {
            throw new BadRequestException(
              'Uno o más asientos seleccionados no pertenecen a esta salida.',
            );
          }

          for (const seat of seats) {
            if (seat.status === SeatStatus.SOLD) {
              throw new ConflictException(
                `El asiento ${seat.seatNumber} ya fue comprado por otro usuario.`,
              );
            }

            const lockedByOther =
              seat.status === SeatStatus.LOCKED &&
              seat.lockedBySession !== sessionId &&
              seat.lockExpiresAt !== null &&
              new Date(seat.lockExpiresAt) > now;

            if (lockedByOther) {
              throw new ConflictException(
                `El asiento ${seat.seatNumber} está bloqueado por otro usuario.`,
              );
            }

            const lockExpired =
              seat.status === SeatStatus.LOCKED &&
              seat.lockedBySession === sessionId &&
              seat.lockExpiresAt !== null &&
              new Date(seat.lockExpiresAt) <= now;

            if (lockExpired) {
              throw new ConflictException(
                `Tu reserva temporal para el asiento ${seat.seatNumber} expiró. Selecciónalo nuevamente.`,
              );
            }
          }

          const bookingCode = this.generateBookingCode();
          const totalAmount = Number(trip.price) * seats.length;

          const booking = manager.create(Booking, {
            bookingCode,
            tripId: trip.id,
            passengerName: dto.passengerName.trim(),
            passengerEmail: dto.passengerEmail.trim().toLowerCase(),
            passengerPhone: dto.passengerPhone.trim(),
            totalAmount,
            sessionId,
            identityDocPath: uploadedKey,
            identityDocOriginalName: originalName,
            identityDocMimeType: verifiedMimeType,
            identityVerifiedUploaded: Boolean(uploadedKey),
          });

          const persistedBooking = await manager.save(Booking, booking);

          for (const seat of seats) {
            seat.status = SeatStatus.SOLD;
            seat.lockedBySession = null;
            seat.lockExpiresAt = null;
            seat.bookingId = persistedBooking.id;
          }

          await manager.save(Seat, seats);

          return {
            savedBooking: persistedBooking,
            soldSeatNumbers: seats.map((s) => s.seatNumber),
          };
        });
      } catch (err) {
        const pgCode =
          err instanceof QueryFailedError
            ? (err.driverError as { code?: string } | undefined)?.code
            : undefined;
        if (pgCode === '23505' && attempt < maxAttempts) {
          continue;
        }
        throw err;
      }
    }

    throw new ConflictException(
      'No se pudo generar un folio único. Intenta de nuevo.',
    );
  }

  async findAll(
    page = 1,
    limit = 20,
  ): Promise<{
    data: BookingResponse[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));

    const [bookings, total] = await this.bookingsRepo.findAndCount({
      relations: ['trip', 'trip.route', 'seats'],
      order: { createdAt: 'DESC' },
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    });

    return {
      data: bookings.map((b) => this.normalizeBooking(b)),
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit) || 1,
      },
    };
  }

  async findOneById(id: string): Promise<BookingResponse> {
    const booking = await this.bookingsRepo.findOne({
      where: { id },
      relations: ['trip', 'trip.route', 'seats'],
    });
    if (!booking) {
      throw new NotFoundException('Reservación no encontrada.');
    }
    return this.normalizeBooking(booking);
  }

  async findByCode(code: string, email: string): Promise<BookingResponse> {
    const normalizedCode = code.trim().toUpperCase();
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail) {
      throw new BadRequestException(
        'Ingresa el correo electrónico registrado en la compra para consultar tu boleto.',
      );
    }

    const booking = await this.bookingsRepo.findOne({
      where: { bookingCode: normalizedCode },
      relations: ['trip', 'trip.route', 'seats'],
    });

    if (!booking || booking.passengerEmail.toLowerCase() !== normalizedEmail) {
      throw new NotFoundException(
        `No se encontró una reservación con folio ${normalizedCode} asociada a ese correo.`,
      );
    }
    return this.normalizeBooking(booking);
  }

  async getIdentityDocumentStream(id: string): Promise<{
    stream: Readable;
    originalName: string;
    mimeType: string;
  }> {
    const booking = await this.bookingsRepo.findOne({ where: { id } });
    if (!booking || !booking.identityDocPath) {
      throw new NotFoundException(
        'Esta reservación no cuenta con un archivo de identidad adjunto.',
      );
    }

    const { stream, contentType } = await this.s3Storage.getObjectStream(
      booking.identityDocPath,
    );

    return {
      stream,
      originalName: booking.identityDocOriginalName || 'identificacion',
      mimeType: booking.identityDocMimeType || contentType,
    };
  }

  verifyDocumentSignatureOrThrow(id: string, exp?: string, sig?: string): void {
    const expNum = exp ? parseInt(exp, 10) : NaN;
    if (!this.sessionTokenService.verifyDocumentAccess(id, expNum, sig || '')) {
      throw new ForbiddenException(
        'Enlace de verificación expirado o firma inválida.',
      );
    }
  }

  private normalizeBooking(booking: Booking): BookingResponse {
    booking.totalAmount = Number(booking.totalAmount);
    if (booking.trip) {
      booking.trip.price = Number(booking.trip.price);
      if (booking.trip.route) {
        booking.trip.route.basePrice = Number(booking.trip.route.basePrice);
      }
    }
    if (booking.seats) {
      booking.seats.sort((a, b) => {
        if (a.rowNumber !== b.rowNumber) return a.rowNumber - b.rowNumber;
        return a.columnLetter.localeCompare(b.columnLetter);
      });
    }

    let identityDocumentUrl: string | null = null;
    if (booking.identityVerifiedUploaded && booking.identityDocPath) {
      const { queryString } = this.sessionTokenService.signDocumentAccess(
        booking.id,
        900,
      );
      identityDocumentUrl = `/api/bookings/${booking.id}/identity-document?${queryString}`;
    }

    return Object.assign(booking, { identityDocumentUrl });
  }

  private generateBookingCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = randomBytes(6);
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars.charAt(bytes[i] % chars.length);
    }
    return `CHH-${suffix}`;
  }
}
