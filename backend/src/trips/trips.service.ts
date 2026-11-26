import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Trip } from './trip.entity';
import { Seat, SeatStatus } from './seat.entity';
import { BusLayout } from './bus-layout.entity';
import { Route } from '../routes/route.entity';
import { CreateTripDto } from './dto/create-trip.dto';

const DEFAULT_COLUMNS = ['A', 'B', 'C', 'D'];
const DEFAULT_ROWS = 8;

@Injectable()
export class TripsService {
  constructor(
    @InjectRepository(Trip)
    private readonly tripsRepo: Repository<Trip>,
    @InjectRepository(Seat)
    private readonly seatsRepo: Repository<Seat>,
    @InjectRepository(Route)
    private readonly routesRepo: Repository<Route>,
    @InjectRepository(BusLayout)
    private readonly layoutsRepo: Repository<BusLayout>,
  ) {}

  async createTripWithSeats(dto: CreateTripDto): Promise<Trip> {
    const route = await this.routesRepo.findOne({
      where: { id: dto.routeId },
      relations: ['busLayout'],
    });
    if (!route) {
      throw new NotFoundException('Ruta no encontrada');
    }

    const layout =
      route.busLayout ??
      (await this.layoutsRepo.findOne({
        where: {},
        order: { totalSeats: 'ASC' },
      }));

    const rows = layout?.rows ?? DEFAULT_ROWS;
    const columns = layout?.columns ?? DEFAULT_COLUMNS;

    const trip = this.tripsRepo.create({
      routeId: route.id,
      departureTime: new Date(dto.departureTime),
      busUnit:
        dto.busUnit?.trim() || `CHH-${Math.floor(100 + Math.random() * 900)}`,
      totalSeats: rows * columns.length,
      price: dto.price ?? Number(route.basePrice),
    });

    const savedTrip = await this.tripsRepo.save(trip);
    const seats = this.buildSeatGrid(savedTrip.id, rows, columns);
    await this.seatsRepo.save(seats);

    return this.findOneWithSeats(savedTrip.id);
  }

  async generateScheduleForRoute(
    route: Route,
    hours: string[],
    daysAhead = 2,
    layout?: BusLayout | null,
  ): Promise<Trip[]> {
    const resolvedLayout =
      layout ??
      route.busLayout ??
      (await this.layoutsRepo.findOne({
        where: {},
        order: { totalSeats: 'ASC' },
      }));

    const rows = resolvedLayout?.rows ?? DEFAULT_ROWS;
    const columns = resolvedLayout?.columns ?? DEFAULT_COLUMNS;

    const createdTrips: Trip[] = [];
    const baseDate = new Date();
    baseDate.setSeconds(0, 0);

    let unitCounter = 101 + Math.floor(Math.random() * 700);

    for (let dayOffset = 0; dayOffset < daysAhead; dayOffset++) {
      for (const hourStr of hours) {
        const [h, m] = hourStr.split(':').map(Number);
        const departure = new Date(baseDate);
        departure.setDate(baseDate.getDate() + dayOffset);
        departure.setHours(h, m, 0, 0);

        if (departure.getTime() <= Date.now() + 15 * 60 * 1000) {
          departure.setDate(departure.getDate() + daysAhead);
        }

        const trip = this.tripsRepo.create({
          routeId: route.id,
          departureTime: departure,
          busUnit: `CHH-${unitCounter++}`,
          totalSeats: rows * columns.length,
          price: Number(route.basePrice),
        });

        const savedTrip = await this.tripsRepo.save(trip);
        const seats = this.buildSeatGrid(savedTrip.id, rows, columns);
        await this.seatsRepo.save(seats);
        createdTrips.push(savedTrip);
      }
    }

    return createdTrips;
  }

  async findOneWithSeats(tripId: string): Promise<Trip> {
    const trip = await this.tripsRepo.findOne({
      where: { id: tripId },
      relations: ['route', 'route.busLayout', 'seats'],
    });
    if (!trip) {
      throw new NotFoundException('Salida no encontrada');
    }

    const now = new Date();
    const expiredIds: string[] = [];
    for (const seat of trip.seats) {
      if (
        seat.status === SeatStatus.LOCKED &&
        seat.lockExpiresAt &&
        new Date(seat.lockExpiresAt) <= now
      ) {
        seat.status = SeatStatus.AVAILABLE;
        seat.lockedBySession = null;
        seat.lockExpiresAt = null;
        expiredIds.push(seat.id);
      }
    }

    if (expiredIds.length > 0) {
      await this.seatsRepo
        .createQueryBuilder()
        .update(Seat)
        .set({
          status: SeatStatus.AVAILABLE,
          lockedBySession: null,
          lockExpiresAt: null,
        })
        .whereInIds(expiredIds)
        .execute();
    }

    trip.seats.sort((a, b) => {
      if (a.rowNumber !== b.rowNumber) return a.rowNumber - b.rowNumber;
      return a.columnLetter.localeCompare(b.columnLetter);
    });

    trip.price = Number(trip.price);
    if (trip.route) {
      trip.route.basePrice = Number(trip.route.basePrice);
    }

    return trip;
  }

  private buildSeatGrid(
    tripId: string,
    totalRows: number,
    columns: string[],
  ): Seat[] {
    const seats: Seat[] = [];
    for (let row = 1; row <= totalRows; row++) {
      for (const col of columns) {
        const seatNumber = `${String(row).padStart(2, '0')}${col}`;
        seats.push(
          this.seatsRepo.create({
            tripId,
            seatNumber,
            rowNumber: row,
            columnLetter: col,
            status: SeatStatus.AVAILABLE,
            lockedBySession: null,
            lockExpiresAt: null,
            bookingId: null,
          }),
        );
      }
    }
    return seats;
  }
}
