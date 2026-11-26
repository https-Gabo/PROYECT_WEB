import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource, LessThan, Repository } from 'typeorm';
import { Seat, SeatStatus } from '../trips/seat.entity';
import { RedisService } from '../redis/redis.service';

export const SEAT_LOCK_DURATION_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_SEATS_PER_SESSION = 6;
export const SEATS_UPDATED_EVENT = 'seats.updated';

export interface SeatBroadcastPayload {
  tripId: string;
  seats: Seat[];
  event?: {
    type: 'LOCKED' | 'UNLOCKED' | 'SOLD' | 'EXPIRED';
    seatNumbers: string[];
    actorSessionId?: string;
  };
}

@Injectable()
export class SeatsService {
  private readonly logger = new Logger(SeatsService.name);

  constructor(
    @InjectRepository(Seat)
    private readonly seatsRepo: Repository<Seat>,
    private readonly dataSource: DataSource,
    private readonly eventEmitter: EventEmitter2,
    private readonly redisService: RedisService,
  ) {}

  emitTripUpdate(payload: SeatBroadcastPayload): void {
    this.eventEmitter.emit(SEATS_UPDATED_EVENT, payload);
  }

  async getTripSeats(tripId: string): Promise<Seat[]> {
    await this.releaseExpiredForTrip(tripId);
    return this.seatsRepo.find({
      where: { tripId },
      order: { rowNumber: 'ASC', columnLetter: 'ASC' },
    });
  }

  async lockSeat(
    tripId: string,
    seatId: string,
    sessionId: string,
  ): Promise<{ seat: Seat; seats: Seat[]; lockExpiresAt: Date }> {
    const now = new Date();
    const lockExpiresAt = new Date(now.getTime() + SEAT_LOCK_DURATION_MS);

    const lockedSeat = await this.dataSource.transaction(async (manager) => {
      const seat = await manager
        .createQueryBuilder(Seat, 'seat')
        .setLock('pessimistic_write')
        .where('seat.id = :seatId AND seat.tripId = :tripId', {
          seatId,
          tripId,
        })
        .getOne();

      if (!seat) {
        throw new NotFoundException('Asiento no encontrado en esta salida.');
      }

      if (seat.status === SeatStatus.SOLD) {
        throw new ConflictException(
          `El asiento ${seat.seatNumber} ya fue comprado.`,
        );
      }

      const isActivelyLocked =
        seat.status === SeatStatus.LOCKED &&
        seat.lockExpiresAt !== null &&
        new Date(seat.lockExpiresAt) > now;

      if (isActivelyLocked && seat.lockedBySession !== sessionId) {
        throw new ConflictException(
          `El asiento ${seat.seatNumber} está siendo seleccionado por otro usuario en este momento.`,
        );
      }

      if (!(isActivelyLocked && seat.lockedBySession === sessionId)) {
        const currentHeldCount = await manager
          .createQueryBuilder(Seat, 's')
          .where('s.tripId = :tripId', { tripId })
          .andWhere('s.status = :status', { status: SeatStatus.LOCKED })
          .andWhere('s.lockedBySession = :sessionId', { sessionId })
          .andWhere('s.lockExpiresAt > :now', { now })
          .getCount();

        if (currentHeldCount >= MAX_SEATS_PER_SESSION) {
          throw new BadRequestException(
            `Puedes seleccionar un máximo de ${MAX_SEATS_PER_SESSION} boletos por compra.`,
          );
        }
      }

      seat.status = SeatStatus.LOCKED;
      seat.lockedBySession = sessionId;
      seat.lockExpiresAt = lockExpiresAt;
      await manager.save(Seat, seat);

      await manager
        .createQueryBuilder()
        .update(Seat)
        .set({ lockExpiresAt })
        .where('tripId = :tripId', { tripId })
        .andWhere('status = :status', { status: SeatStatus.LOCKED })
        .andWhere('lockedBySession = :sessionId', { sessionId })
        .execute();

      return seat;
    });

    const seats = await this.getTripSeats(tripId);
    this.emitTripUpdate({
      tripId,
      seats,
      event: {
        type: 'LOCKED',
        seatNumbers: [lockedSeat.seatNumber],
        actorSessionId: sessionId,
      },
    });

    return { seat: lockedSeat, seats, lockExpiresAt };
  }

  async unlockSeat(
    tripId: string,
    seatId: string,
    sessionId: string,
  ): Promise<{ seats: Seat[] }> {
    const unlockedSeatNumber = await this.dataSource.transaction(
      async (manager) => {
        const seat = await manager
          .createQueryBuilder(Seat, 'seat')
          .setLock('pessimistic_write')
          .where('seat.id = :seatId AND seat.tripId = :tripId', {
            seatId,
            tripId,
          })
          .getOne();

        if (!seat) {
          throw new NotFoundException('Asiento no encontrado.');
        }

        if (
          seat.status === SeatStatus.LOCKED &&
          seat.lockedBySession === sessionId
        ) {
          seat.status = SeatStatus.AVAILABLE;
          seat.lockedBySession = null;
          seat.lockExpiresAt = null;
          await manager.save(Seat, seat);
          return seat.seatNumber;
        }

        return null;
      },
    );

    const seats = await this.getTripSeats(tripId);

    if (unlockedSeatNumber) {
      this.emitTripUpdate({
        tripId,
        seats,
        event: {
          type: 'UNLOCKED',
          seatNumbers: [unlockedSeatNumber],
          actorSessionId: sessionId,
        },
      });
    }

    return { seats };
  }

  async releaseSessionLocks(
    sessionId: string,
    tripId?: string,
  ): Promise<void> {
    const where: Record<string, unknown> = {
      status: SeatStatus.LOCKED,
      lockedBySession: sessionId,
    };
    if (tripId) {
      where.tripId = tripId;
    }

    const heldSeats = await this.seatsRepo.find({ where });
    if (heldSeats.length === 0) return;

    const affectedTrips = new Map<string, string[]>();
    for (const s of heldSeats) {
      const list = affectedTrips.get(s.tripId) ?? [];
      list.push(s.seatNumber);
      affectedTrips.set(s.tripId, list);
    }

    await this.seatsRepo
      .createQueryBuilder()
      .update(Seat)
      .set({
        status: SeatStatus.AVAILABLE,
        lockedBySession: null,
        lockExpiresAt: null,
      })
      .whereInIds(heldSeats.map((s) => s.id))
      .execute();

    for (const [affectedTripId, seatNumbers] of affectedTrips.entries()) {
      const seats = await this.getTripSeats(affectedTripId);
      this.emitTripUpdate({
        tripId: affectedTripId,
        seats,
        event: {
          type: 'UNLOCKED',
          seatNumbers,
          actorSessionId: sessionId,
        },
      });
    }
  }

  private async releaseExpiredForTrip(tripId: string): Promise<void> {
    const now = new Date();
    await this.seatsRepo
      .createQueryBuilder()
      .update(Seat)
      .set({
        status: SeatStatus.AVAILABLE,
        lockedBySession: null,
        lockExpiresAt: null,
      })
      .where('tripId = :tripId', { tripId })
      .andWhere('status = :status', { status: SeatStatus.LOCKED })
      .andWhere('lockExpiresAt <= :now', { now })
      .execute();
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  async releaseExpiredLocks(): Promise<void> {
    // Distributed mutex ensures only one API replica runs the sweep per interval
    const acquired = await this.redisService.acquireDistributedLock(
      'chihuahuenos:cron:expire_locks',
      8500,
    );
    if (!acquired) return;

    const now = new Date();
    const expiredSeats = await this.seatsRepo.find({
      where: {
        status: SeatStatus.LOCKED,
        lockExpiresAt: LessThan(now),
      },
    });

    if (expiredSeats.length === 0) return;

    const affectedTrips = new Map<string, string[]>();
    for (const seat of expiredSeats) {
      const list = affectedTrips.get(seat.tripId) ?? [];
      list.push(seat.seatNumber);
      affectedTrips.set(seat.tripId, list);
    }

    await this.seatsRepo
      .createQueryBuilder()
      .update(Seat)
      .set({
        status: SeatStatus.AVAILABLE,
        lockedBySession: null,
        lockExpiresAt: null,
      })
      .whereInIds(expiredSeats.map((s) => s.id))
      .execute();

    this.logger.log(
      `Liberados ${expiredSeats.length} asientos con reserva expirada.`,
    );

    for (const [tripId, seatNumbers] of affectedTrips.entries()) {
      const seats = await this.getTripSeats(tripId);
      this.emitTripUpdate({
        tripId,
        seats,
        event: {
          type: 'EXPIRED',
          seatNumbers,
        },
      });
    }
  }
}
