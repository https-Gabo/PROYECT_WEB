import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';
import { randomUUID } from 'crypto';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: RedisClientType | null = null;
  private readonly instanceId = randomUUID();

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const url = this.configService.get<string>('REDIS_URL');
    if (!url) return;

    this.client = createClient({ url });
    this.client.on('error', (err) => {
      this.logger.error(`Redis error: ${err.message}`);
    });

    await this.client.connect();
    this.logger.log(`Redis conectado (${this.instanceId.slice(0, 8)})`);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client?.isOpen) {
      await this.client.quit();
    }
  }

  /**
   * Distributed mutex using Redis SET NX PX for multi-replica cron coordination.
   */
  async acquireDistributedLock(key: string, ttlMs: number): Promise<boolean> {
    if (!this.client?.isOpen) return true;
    const result = await this.client.set(key, this.instanceId, {
      NX: true,
      PX: ttlMs,
    });
    return result === 'OK';
  }

  async registerSocketSession(
    socketId: string,
    sessionId: string,
  ): Promise<void> {
    if (!this.client?.isOpen) return;
    const multi = this.client.multi();
    multi.set(`ws:socket:${socketId}`, sessionId, { EX: 3600 });
    multi.sAdd(`ws:session:${sessionId}:sockets`, socketId);
    multi.expire(`ws:session:${sessionId}:sockets`, 3600);
    await multi.exec();
  }

  async unregisterSocketSession(
    socketId: string,
  ): Promise<{ sessionId: string | null; remainingSockets: number }> {
    if (!this.client?.isOpen) {
      return { sessionId: null, remainingSockets: 0 };
    }

    const sessionId = await this.client.get(`ws:socket:${socketId}`);
    await this.client.del(`ws:socket:${socketId}`);

    if (!sessionId) {
      return { sessionId: null, remainingSockets: 0 };
    }

    await this.client.sRem(`ws:session:${sessionId}:sockets`, socketId);
    const remainingSockets = await this.client.sCard(
      `ws:session:${sessionId}:sockets`,
    );
    return { sessionId, remainingSockets };
  }

  async hasActiveSockets(sessionId: string): Promise<boolean> {
    if (!this.client?.isOpen) return false;
    const count = await this.client.sCard(`ws:session:${sessionId}:sockets`);
    return count > 0;
  }
}
