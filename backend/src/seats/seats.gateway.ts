import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { OnEvent } from '@nestjs/event-emitter';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import {
  SeatsService,
  SeatBroadcastPayload,
  SEATS_UPDATED_EVENT,
} from './seats.service';
import { SessionTokenService } from '../auth/session-token.service';
import { RedisService } from '../redis/redis.service';

@WebSocketGateway({
  namespace: '/seats',
})
export class SeatsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(SeatsGateway.name);

  constructor(
    private readonly seatsService: SeatsService,
    private readonly sessionTokenService: SessionTokenService,
    private readonly redisService: RedisService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const rawToken =
      typeof client.handshake.auth?.sessionToken === 'string'
        ? client.handshake.auth.sessionToken
        : typeof client.handshake.query?.sessionToken === 'string'
          ? client.handshake.query.sessionToken
          : null;

    if (rawToken) {
      try {
        const sessionId = this.sessionTokenService.verifySessionToken(rawToken);
        await this.redisService.registerSocketSession(client.id, sessionId);
      } catch {
        this.logger.warn(`Socket ${client.id} rechazado por token inválido.`);
        client.disconnect(true);
        return;
      }
    }
    this.logger.debug(`Cliente conectado: ${client.id}`);
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const { sessionId, remainingSockets } =
      await this.redisService.unregisterSocketSession(client.id);

    if (!sessionId || remainingSockets > 0) return;

    // Grace period for page reload; verifies against Redis across all replicas before releasing
    setTimeout(async () => {
      try {
        const stillActive = await this.redisService.hasActiveSockets(sessionId);
        if (!stillActive) {
          await this.seatsService.releaseSessionLocks(sessionId);
        }
      } catch (err) {
        this.logger.error(
          `Error liberando asientos de sesión ${sessionId}`,
          err,
        );
      }
    }, 12000);
  }

  @SubscribeMessage('trip:join')
  async handleJoinTrip(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { tripId: string; sessionToken?: string },
  ) {
    if (!payload?.tripId) return;

    if (payload.sessionToken) {
      try {
        const sessionId = this.sessionTokenService.verifySessionToken(
          payload.sessionToken,
        );
        await this.redisService.registerSocketSession(client.id, sessionId);
      } catch {
        client.emit('seats:error', { message: 'Token de sesión inválido.' });
        return;
      }
    }

    for (const room of client.rooms) {
      if (room.startsWith('trip:') && room !== `trip:${payload.tripId}`) {
        await client.leave(room);
      }
    }

    await client.join(`trip:${payload.tripId}`);
    const seats = await this.seatsService.getTripSeats(payload.tripId);
    client.emit('seats:snapshot', { tripId: payload.tripId, seats });
  }

  @SubscribeMessage('trip:leave')
  async handleLeaveTrip(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { tripId: string },
  ) {
    if (!payload?.tripId) return;
    await client.leave(`trip:${payload.tripId}`);
  }

  @OnEvent(SEATS_UPDATED_EVENT)
  handleSeatsUpdatedEvent(payload: SeatBroadcastPayload): void {
    if (!this.server) return;
    this.server.to(`trip:${payload.tripId}`).emit('seats:updated', payload);
  }
}
