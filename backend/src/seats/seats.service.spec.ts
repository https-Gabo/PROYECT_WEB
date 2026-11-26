import { BadRequestException, ConflictException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource, Repository } from 'typeorm';
import { SeatsService, SEATS_UPDATED_EVENT } from './seats.service';
import { Seat, SeatStatus } from '../trips/seat.entity';
import { RedisService } from '../redis/redis.service';

describe('SeatsService (Concurrent Seat Locking)', () => {
  const tripId = '11111111-1111-4111-8111-111111111111';
  const seatId = '22222222-2222-4222-8222-222222222222';

  function createService(mockSeat: Partial<Seat>, currentHeldCount = 0) {
    const qbSelect = {
      setLock: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(mockSeat),
      getCount: jest.fn().mockResolvedValue(currentHeldCount),
    };
    const qbUpdate = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({}),
    };

    const manager = {
      createQueryBuilder: jest
        .fn()
        .mockImplementation((entity?: unknown) =>
          entity ? qbSelect : qbUpdate,
        ),
      save: jest.fn().mockImplementation((_e, s) => Promise.resolve(s)),
    };

    const dataSource = {
      transaction: jest.fn().mockImplementation((cb) => cb(manager)),
    } as unknown as DataSource;

    const seatsRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qbUpdate),
      find: jest.fn().mockResolvedValue([mockSeat]),
    } as unknown as Repository<Seat>;

    const eventEmitter = {
      emit: jest.fn(),
    } as unknown as EventEmitter2;

    const redisService = {
      acquireDistributedLock: jest.fn().mockResolvedValue(true),
    } as unknown as RedisService;

    return {
      service: new SeatsService(
        seatsRepo,
        dataSource,
        eventEmitter,
        redisService,
      ),
      eventEmitter,
    };
  }

  it('locks an available seat and emits decoupled domain event', async () => {
    const seat: Partial<Seat> = {
      id: seatId,
      tripId,
      seatNumber: '01A',
      status: SeatStatus.AVAILABLE,
      lockedBySession: null,
      lockExpiresAt: null,
    };

    const { service, eventEmitter } = createService(seat);
    const result = await service.lockSeat(tripId, seatId, 'usr-session-A');

    expect(result.seat.status).toBe(SeatStatus.LOCKED);
    expect(result.seat.lockedBySession).toBe('usr-session-A');
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      SEATS_UPDATED_EVENT,
      expect.objectContaining({
        tripId,
        event: expect.objectContaining({
          type: 'LOCKED',
          seatNumbers: ['01A'],
        }),
      }),
    );
  });

  it('throws 409 Conflict when seat is actively locked by another session', async () => {
    const seat: Partial<Seat> = {
      id: seatId,
      tripId,
      seatNumber: '01A',
      status: SeatStatus.LOCKED,
      lockedBySession: 'usr-session-A',
      lockExpiresAt: new Date(Date.now() + 120_000),
    };

    const { service } = createService(seat);
    await expect(
      service.lockSeat(tripId, seatId, 'usr-session-B'),
    ).rejects.toThrow(ConflictException);
  });

  it('throws 409 Conflict when seat is already SOLD', async () => {
    const seat: Partial<Seat> = {
      id: seatId,
      tripId,
      seatNumber: '01A',
      status: SeatStatus.SOLD,
    };

    const { service } = createService(seat);
    await expect(
      service.lockSeat(tripId, seatId, 'usr-session-A'),
    ).rejects.toThrow(ConflictException);
  });

  it('enforces max 6 seats per session limit', async () => {
    const seat: Partial<Seat> = {
      id: seatId,
      tripId,
      seatNumber: '02C',
      status: SeatStatus.AVAILABLE,
      lockedBySession: null,
      lockExpiresAt: null,
    };

    const { service } = createService(seat, 6);
    await expect(
      service.lockSeat(tripId, seatId, 'usr-session-A'),
    ).rejects.toThrow(BadRequestException);
  });
});
