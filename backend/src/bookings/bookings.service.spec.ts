import { BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { BookingsService } from './bookings.service';
import { Booking } from './booking.entity';
import { SeatsService } from '../seats/seats.service';
import { SessionTokenService } from '../auth/session-token.service';
import { S3StorageService } from '../storage/s3-storage.service';
import { SeatStatus } from '../trips/seat.entity';

describe('BookingsService (Security, Rollback & Collision Retry)', () => {
  const tripId = '11111111-1111-4111-8111-111111111111';
  const seatId = '22222222-2222-4222-8222-222222222222';
  const bookingId = '33333333-3333-4333-8333-333333333333';

  it('rejects spoofed identity file via magic bytes before uploading to S3', async () => {
    const s3Storage = {
      uploadObject: jest.fn(),
      deleteObject: jest.fn(),
    } as unknown as S3StorageService;

    const sessionTokenService = {
      verifySessionToken: jest.fn().mockReturnValue('usr-valid'),
    } as unknown as SessionTokenService;

    const service = new BookingsService(
      {} as Repository<Booking>,
      {} as DataSource,
      {} as SeatsService,
      sessionTokenService,
      s3Storage,
    );

    const fakeFile = {
      originalname: 'evil.jpg',
      mimetype: 'image/jpeg',
      buffer: Buffer.from('<script>alert(1)</script>'),
    } as Express.Multer.File;

    await expect(
      service.create(
        {
          tripId,
          seatIds: [seatId],
          sessionToken: 'usr-valid.sig',
          passengerName: 'Test User',
          passengerEmail: 'test@example.com',
          passengerPhone: '5512345678',
        },
        fakeFile,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(s3Storage.uploadObject).not.toHaveBeenCalled();
  });

  it('cleans up uploaded S3 object when transaction fails with 409 Conflict', async () => {
    const s3Storage = {
      uploadObject: jest.fn().mockResolvedValue(undefined),
      deleteObject: jest.fn().mockResolvedValue(undefined),
    } as unknown as S3StorageService;

    const sessionTokenService = {
      verifySessionToken: jest.fn().mockReturnValue('usr-valid'),
    } as unknown as SessionTokenService;

    const dataSource = {
      transaction: jest
        .fn()
        .mockRejectedValue(new ConflictException('Asiento ocupado')),
    } as unknown as DataSource;

    const service = new BookingsService(
      {} as Repository<Booking>,
      dataSource,
      {} as SeatsService,
      sessionTokenService,
      s3Storage,
    );

    const validPdf = {
      originalname: 'ine.pdf',
      mimetype: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\nvalid content\n'),
    } as Express.Multer.File;

    await expect(
      service.create(
        {
          tripId,
          seatIds: [seatId],
          sessionToken: 'usr-valid.sig',
          passengerName: 'Test User',
          passengerEmail: 'test@example.com',
          passengerPhone: '5512345678',
        },
        validPdf,
      ),
    ).rejects.toThrow(ConflictException);

    expect(s3Storage.uploadObject).toHaveBeenCalledTimes(1);
    expect(s3Storage.deleteObject).toHaveBeenCalledTimes(1);
  });

  it('retries booking code generation when PostgreSQL throws unique violation 23505', async () => {
    let attempts = 0;
    const savedBooking = {
      id: bookingId,
      bookingCode: 'CHH-RETRY1',
      totalAmount: 680,
      identityVerifiedUploaded: false,
      identityDocPath: null,
      seats: [],
    };

    const manager = {
      findOne: jest.fn().mockResolvedValue({ id: tripId, price: 680 }),
      createQueryBuilder: jest.fn().mockReturnValue({
        setLock: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([
          {
            id: seatId,
            seatNumber: '01A',
            status: SeatStatus.LOCKED,
            lockedBySession: 'usr-valid',
            lockExpiresAt: new Date(Date.now() + 60_000),
          },
        ]),
      }),
      create: jest.fn().mockReturnValue(savedBooking),
      save: jest.fn().mockImplementation(async () => {
        attempts++;
        if (attempts === 1) {
          throw new QueryFailedError('INSERT', [], {
            code: '23505',
          } as unknown as Error);
        }
        return savedBooking;
      }),
    };

    const dataSource = {
      transaction: jest.fn().mockImplementation((cb) => cb(manager)),
    } as unknown as DataSource;

    const bookingsRepo = {
      findOne: jest.fn().mockResolvedValue(savedBooking),
    } as unknown as Repository<Booking>;

    const seatsService = {
      getTripSeats: jest.fn().mockResolvedValue([]),
      emitTripUpdate: jest.fn(),
    } as unknown as SeatsService;

    const sessionTokenService = {
      verifySessionToken: jest.fn().mockReturnValue('usr-valid'),
      signDocumentAccess: jest.fn(),
    } as unknown as SessionTokenService;

    const service = new BookingsService(
      bookingsRepo,
      dataSource,
      seatsService,
      sessionTokenService,
      {} as S3StorageService,
    );

    const res = await service.create({
      tripId,
      seatIds: [seatId],
      sessionToken: 'usr-valid.sig',
      passengerName: 'Test User',
      passengerEmail: 'test@example.com',
      passengerPhone: '5512345678',
    });

    expect(res.id).toBe(bookingId);
    expect(dataSource.transaction).toHaveBeenCalledTimes(2);
  });
});
