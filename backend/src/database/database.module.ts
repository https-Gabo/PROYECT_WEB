import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Route } from '../routes/route.entity';
import { BusLayout } from '../trips/bus-layout.entity';
import { TripsModule } from '../trips/trips.module';
import { SeedService } from './seed.service';

@Module({
  imports: [TypeOrmModule.forFeature([Route, BusLayout]), TripsModule],
  providers: [SeedService],
})
export class DatabaseModule {}
