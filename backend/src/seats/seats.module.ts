import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Seat } from '../trips/seat.entity';
import { SeatsService } from './seats.service';
import { SeatsGateway } from './seats.gateway';
import { SeatsController } from './seats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Seat])],
  controllers: [SeatsController],
  providers: [SeatsService, SeatsGateway],
  exports: [SeatsService, SeatsGateway],
})
export class SeatsModule {}
