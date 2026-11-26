import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Route } from './route.entity';
import { Trip } from '../trips/trip.entity';
import { Seat, SeatStatus } from '../trips/seat.entity';
import { BusLayout } from '../trips/bus-layout.entity';
import { CreateRouteDto } from './dto/create-route.dto';
import { TripsService } from '../trips/trips.service';

export interface RouteTripWithCounts {
  id: string;
  routeId: string;
  departureTime: Date;
  busUnit: string;
  totalSeats: number;
  price: number;
  availableSeats: number;
  lockedSeats: number;
  soldSeats: number;
}

@Injectable()
export class RoutesService {
  constructor(
    @InjectRepository(Route)
    private readonly routesRepo: Repository<Route>,
    @InjectRepository(Trip)
    private readonly tripsRepo: Repository<Trip>,
    @InjectRepository(Seat)
    private readonly seatsRepo: Repository<Seat>,
    @InjectRepository(BusLayout)
    private readonly layoutsRepo: Repository<BusLayout>,
    private readonly tripsService: TripsService,
  ) {}

  async getBusLayouts(): Promise<BusLayout[]> {
    return this.layoutsRepo.find({ order: { totalSeats: 'ASC' } });
  }

  /**
   * Uses SQL aggregation (COUNT FILTER) and future departure filtering to avoid O(N*seats) memory loads.
   */
  async findAll(options?: {
    includeInactive?: boolean;
    page?: number;
    limit?: number;
  }): Promise<{
    data: Array<Omit<Route, 'trips'> & { trips: RouteTripWithCounts[] }>;
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const includeInactive = options?.includeInactive ?? false;
    const page = Math.max(1, options?.page ?? 1);
    const limit = Math.min(50, Math.max(1, options?.limit ?? 20));

    const [routes, total] = await this.routesRepo.findAndCount({
      where: includeInactive ? {} : { isActive: true },
      relations: ['busLayout'],
      order: { createdAt: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    if (routes.length === 0) {
      return {
        data: [],
        meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
      };
    }

    const routeIds = routes.map((r) => r.id);
    const now = new Date();

    // Load only upcoming trips (or within last 15 min) for active page routes
    const cutoff = new Date(now.getTime() - 15 * 60 * 1000);
    const trips = await this.tripsRepo
      .createQueryBuilder('trip')
      .where('trip.routeId IN (:...routeIds)', { routeIds })
      .andWhere('trip.departureTime >= :cutoff', { cutoff })
      .orderBy('trip.departureTime', 'ASC')
      .getMany();

    const tripIds = trips.map((t) => t.id);
    const countsByTrip = new Map<
      string,
      { available: number; locked: number; sold: number }
    >();

    if (tripIds.length > 0) {
      const rawCounts = await this.seatsRepo
        .createQueryBuilder('seat')
        .select('seat.tripId', 'tripId')
        .addSelect(
          `COUNT(*) FILTER (WHERE seat.status = 'AVAILABLE' OR (seat.status = 'LOCKED' AND seat."lockExpiresAt" <= :now))`,
          'available',
        )
        .addSelect(
          `COUNT(*) FILTER (WHERE seat.status = 'LOCKED' AND seat."lockExpiresAt" > :now)`,
          'locked',
        )
        .addSelect(
          `COUNT(*) FILTER (WHERE seat.status = 'SOLD')`,
          'sold',
        )
        .where('seat.tripId IN (:...tripIds)', { tripIds })
        .setParameter('now', now)
        .groupBy('seat.tripId')
        .getRawMany<{
          tripId: string;
          available: string;
          locked: string;
          sold: string;
        }>();

      for (const row of rawCounts) {
        countsByTrip.set(row.tripId, {
          available: Number(row.available),
          locked: Number(row.locked),
          sold: Number(row.sold),
        });
      }
    }

    const tripsByRoute = new Map<string, RouteTripWithCounts[]>();
    for (const trip of trips) {
      const counts = countsByTrip.get(trip.id) ?? {
        available: trip.totalSeats,
        locked: 0,
        sold: 0,
      };
      const list = tripsByRoute.get(trip.routeId) ?? [];
      list.push({
        id: trip.id,
        routeId: trip.routeId,
        departureTime: trip.departureTime,
        busUnit: trip.busUnit,
        totalSeats: trip.totalSeats,
        price: Number(trip.price),
        availableSeats: counts.available,
        lockedSeats: counts.locked,
        soldSeats: counts.sold,
      });
      tripsByRoute.set(trip.routeId, list);
    }

    const data = routes.map((route) => ({
      ...route,
      basePrice: Number(route.basePrice),
      trips: tripsByRoute.get(route.id) ?? [],
    }));

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async findOne(id: string): Promise<Route> {
    const route = await this.routesRepo.findOne({
      where: { id },
      relations: ['busLayout', 'trips'],
    });
    if (!route) {
      throw new NotFoundException('Ruta no encontrada');
    }
    return route;
  }

  async create(dto: CreateRouteDto): Promise<Route> {
    const originState = dto.originState.trim();
    const destinationState = dto.destinationState.trim();
    const originCode = dto.originCode.trim().toUpperCase();
    const destinationCode = dto.destinationCode.trim().toUpperCase();

    const existing = await this.routesRepo
      .createQueryBuilder('route')
      .where('LOWER(route.originState) = LOWER(:originState)', { originState })
      .andWhere('LOWER(route.destinationState) = LOWER(:destinationState)', {
        destinationState,
      })
      .getOne();

    if (existing) {
      throw new ConflictException(
        `La ruta ${originState} – ${destinationState} ya existe en el sistema.`,
      );
    }

    let layout: BusLayout | null = null;
    if (dto.busLayoutId) {
      layout = await this.layoutsRepo.findOne({
        where: { id: dto.busLayoutId },
      });
      if (!layout) {
        throw new NotFoundException('Configuración de cabina no encontrada.');
      }
    } else {
      layout = await this.layoutsRepo.findOne({
        where: {},
        order: { totalSeats: 'ASC' },
      });
    }

    const route = this.routesRepo.create({
      originState,
      originCode,
      destinationState,
      destinationCode,
      basePrice: dto.basePrice,
      durationMinutes: dto.durationMinutes,
      distanceKm: dto.distanceKm ?? Math.round(dto.durationMinutes * 1.35),
      serviceClass: dto.serviceClass?.trim() || 'Ejecutivo Plus',
      description:
        dto.description?.trim() ||
        `Servicio directo de primera clase entre ${originState} y ${destinationState}.`,
      busLayoutId: layout?.id ?? null,
      isActive: true,
    });

    const savedRoute = await this.routesRepo.save(route);

    const hours =
      dto.departureHours && dto.departureHours.length > 0
        ? dto.departureHours
        : ['08:00', '14:30', '21:00'];

    await this.tripsService.generateScheduleForRoute(
      savedRoute,
      hours,
      2,
      layout,
    );

    const refreshed = await this.findAll({ includeInactive: true, limit: 50 });
    return (
      (refreshed.data.find((r) => r.id === savedRoute.id) as unknown as Route) ||
      savedRoute
    );
  }

  async toggleActive(id: string): Promise<Route> {
    const route = await this.findOne(id);
    route.isActive = !route.isActive;
    await this.routesRepo.save(route);
    return route;
  }

  async remove(id: string): Promise<{ deleted: boolean }> {
    const route = await this.routesRepo.findOne({ where: { id } });
    if (!route) {
      throw new NotFoundException('Ruta no encontrada');
    }

    const trips = await this.tripsRepo.find({ where: { routeId: id } });
    if (trips.length > 0) {
      const soldCount = await this.seatsRepo.count({
        where: {
          tripId: In(trips.map((t) => t.id)),
          status: SeatStatus.SOLD,
        },
      });
      if (soldCount > 0) {
        throw new ConflictException(
          'No se puede eliminar una ruta con boletos vendidos. Puedes desactivarla en su lugar.',
        );
      }
    }

    await this.routesRepo.remove(route);
    return { deleted: true };
  }
}
