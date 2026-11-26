import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Headers,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SeatsService } from './seats.service';
import { LockSeatDto } from './dto/lock-seat.dto';
import { SessionTokenService } from '../auth/session-token.service';

@ApiTags('Asientos y Bloqueo Concurrente')
@Controller('trips/:tripId/seats')
export class SeatsController {
  constructor(
    private readonly seatsService: SeatsService,
    private readonly sessionTokenService: SessionTokenService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Obtiene el estado actual de todos los asientos' })
  getSeats(@Param('tripId', ParseUUIDPipe) tripId: string) {
    return this.seatsService.getTripSeats(tripId);
  }

  @Post(':seatId/lock')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Bloquea atómicamente un asiento para la sesión verificada',
  })
  lockSeat(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('seatId', ParseUUIDPipe) seatId: string,
    @Body() dto: LockSeatDto,
  ) {
    const sessionId = this.sessionTokenService.verifySessionToken(
      dto.sessionToken,
    );
    return this.seatsService.lockSeat(tripId, seatId, sessionId);
  }

  @Post(':seatId/unlock')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Libera un asiento bloqueado por la misma sesión' })
  unlockSeat(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('seatId', ParseUUIDPipe) seatId: string,
    @Body() dto: LockSeatDto,
  ) {
    const sessionId = this.sessionTokenService.verifySessionToken(
      dto.sessionToken,
    );
    return this.seatsService.unlockSeat(tripId, seatId, sessionId);
  }

  @Delete('locks')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary: 'Libera todos los asientos apartados por la sesión autenticada',
  })
  async releaseTripSessionLocks(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Headers('x-session-token') sessionToken: string,
  ) {
    const sessionId =
      this.sessionTokenService.verifySessionToken(sessionToken);
    await this.seatsService.releaseSessionLocks(sessionId, tripId);
    const seats = await this.seatsService.getTripSeats(tripId);
    return { seats };
  }
}
