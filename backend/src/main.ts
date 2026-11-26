import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { RedisIoAdapter } from './redis/redis-io.adapter';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.setGlobalPrefix('api');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const allowedOriginsRaw = configService.get<string>(
    'ALLOWED_ORIGINS',
    'http://localhost:3000,http://127.0.0.1:3000',
  );
  const allowedOrigins = allowedOriginsRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server requests (no Origin header) or whitelisted origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origen CORS no permitido: ${origin}`), false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  const redisUrl = configService.get<string>('REDIS_URL');
  const redisIoAdapter = new RedisIoAdapter(app, allowedOrigins);
  if (redisUrl) {
    await redisIoAdapter.connectToRedis(redisUrl);
  }
  app.useWebSocketAdapter(redisIoAdapter);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // OpenAPI / Swagger documentation at /api/docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Chihuahueños S.A. de C.V. — API Enterprise')
    .setDescription(
      'API de compra de boletos interestatales con bloqueo concurrente distribuido, RBAC JWT, almacenamiento S3 y validación de identidad por magic bytes.',
    )
    .setVersion('2.0.0')
    .addBearerAuth()
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, swaggerDocument);

  const port = configService.get<number>('PORT', 4000);
  await app.listen(port, '0.0.0.0');
  logger.log(
    `API Enterprise de Chihuahueños activa en puerto ${port} | Docs: /api/docs`,
  );
}

bootstrap();
