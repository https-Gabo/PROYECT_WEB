import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Route } from './route.entity';
import { Trip } from '../trips/trip.entity';
import { Seat } from '../trips/seat.entity';
import { BusLayout } from '../trips/bus-layout.entity';
import { RoutesService } from './routes.service';
import { RoutesController } from './routes.controller';
import { TripsModule } from '../trips/trips.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Route, Trip, Seat, BusLayout]),
    TripsModule,
  ],
  controllers: [RoutesController],
  providers: [RoutesService],
  exports: [RoutesService, TypeOrmModule],
})
export class RoutesModule {}
