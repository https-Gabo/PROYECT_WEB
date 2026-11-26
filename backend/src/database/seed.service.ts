import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Route } from '../routes/route.entity';
import { BusLayout } from '../trips/bus-layout.entity';
import { TripsService } from '../trips/trips.service';

const INITIAL_LAYOUTS = [
  {
    name: 'Ejecutivo 32 (8x4)',
    rows: 8,
    columns: ['A', 'B', 'C', 'D'],
    aisleAfterIndex: 2,
    totalSeats: 32,
  },
  {
    name: 'Gran Confort 40 (10x4)',
    rows: 10,
    columns: ['A', 'B', 'C', 'D'],
    aisleAfterIndex: 2,
    totalSeats: 40,
  },
];

const INITIAL_ROUTES = [
  {
    originState: 'Oaxaca',
    originCode: 'OAX',
    destinationState: 'Puebla',
    destinationCode: 'PUE',
    basePrice: 680,
    durationMinutes: 270,
    distanceKm: 342,
    serviceClass: 'Ejecutivo Plus',
    layoutName: 'Ejecutivo 32 (8x4)',
    description:
      'Conexión directa por autopista Cuacnopalan–Oaxaca con asientos reclinables 150° y Wi-Fi satelital.',
    hours: ['07:30', '13:00', '19:30'],
  },
  {
    originState: 'Chihuahua',
    originCode: 'CUU',
    destinationState: 'Nuevo León',
    destinationCode: 'MTY',
    basePrice: 1250,
    durationMinutes: 555,
    distanceKm: 828,
    serviceClass: 'Diamante Nocturno',
    layoutName: 'Ejecutivo 32 (8x4)',
    description:
      'Corredor norte Chihuahua–Monterrey con cabina silenciosa, enchufes USB-C y refrigerio incluido.',
    hours: ['08:00', '15:30', '22:00'],
  },
  {
    originState: 'Baja California Norte',
    originCode: 'BCN',
    destinationState: 'Baja California Sur',
    destinationCode: 'BCS',
    basePrice: 1490,
    durationMinutes: 720,
    distanceKm: 1180,
    serviceClass: 'Panorámico Baja',
    layoutName: 'Ejecutivo 32 (8x4)',
    description:
      'Recorrido transpeninsular panorámico con vista al Pacífico y Mar de Cortés en unidad de doble climatización.',
    hours: ['06:30', '14:00', '20:30'],
  },
  {
    originState: 'Chihuahua',
    originCode: 'CUU',
    destinationState: 'CDMX',
    destinationCode: 'CDMX',
    basePrice: 1850,
    durationMinutes: 990,
    distanceKm: 1445,
    serviceClass: 'Gran Confort',
    layoutName: 'Gran Confort 40 (10x4)',
    description:
      'Nuestra ruta insignia hacia la Ciudad de México. Descanso ergonómico, entretenimiento individual y servicio expreso.',
    hours: ['09:00', '17:00', '21:30'],
  },
];

const SEED_ADVISORY_LOCK_KEY = 420042;

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Route)
    private readonly routesRepo: Repository<Route>,
    @InjectRepository(BusLayout)
    private readonly layoutsRepo: Repository<BusLayout>,
    private readonly tripsService: TripsService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === 'test') return;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();

    try {
      // Advisory lock prevents race conditions when multiple replicas boot simultaneously
      await queryRunner.query(`SELECT pg_advisory_lock($1)`, [
        SEED_ADVISORY_LOCK_KEY,
      ]);

      const layoutMap = new Map<string, BusLayout>();
      for (const layoutDef of INITIAL_LAYOUTS) {
        let existing = await this.layoutsRepo.findOne({
          where: { name: layoutDef.name },
        });
        if (!existing) {
          existing = await this.layoutsRepo.save(
            this.layoutsRepo.create(layoutDef),
          );
        }
        layoutMap.set(existing.name, existing);
      }

      const existingCount = await this.routesRepo.count();
      if (existingCount > 0) {
        // Ensure existing routes have a busLayoutId linked
        const defaultLayout = layoutMap.get('Ejecutivo 32 (8x4)');
        if (defaultLayout) {
          await this.routesRepo
            .createQueryBuilder()
            .update(Route)
            .set({ busLayoutId: defaultLayout.id })
            .where('busLayoutId IS NULL')
            .execute();
        }
        this.logger.log(
          `Base de datos ya inicializada (${existingCount} rutas).`,
        );
        return;
      }

      this.logger.log(
        'Sembrando rutas iniciales y layouts de Chihuahueños S.A. de C.V....',
      );

      for (const item of INITIAL_ROUTES) {
        const layout = layoutMap.get(item.layoutName) ?? null;
        const route = this.routesRepo.create({
          originState: item.originState,
          originCode: item.originCode,
          destinationState: item.destinationState,
          destinationCode: item.destinationCode,
          basePrice: item.basePrice,
          durationMinutes: item.durationMinutes,
          distanceKm: item.distanceKm,
          serviceClass: item.serviceClass,
          description: item.description,
          busLayoutId: layout?.id ?? null,
          isActive: true,
        });

        const savedRoute = await this.routesRepo.save(route);
        await this.tripsService.generateScheduleForRoute(
          savedRoute,
          item.hours,
          2,
          layout,
        );
      }

      this.logger.log('Sembrado inicial completado con éxito.');
    } finally {
      await queryRunner
        .query(`SELECT pg_advisory_unlock($1)`, [SEED_ADVISORY_LOCK_KEY])
        .catch(() => {});
      await queryRunner.release();
    }
  }
}
