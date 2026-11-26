import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Res,
  Headers,
  ParseUUIDPipe,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

@ApiTags('Reservaciones y Verificación de Identidad')
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly bookingsService: BookingsService,
    private readonly jwtService: JwtService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: '[ADMIN] Lista paginada de todas las reservaciones' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findAll(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.bookingsService.findAll(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get('code/:code')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({
    summary: 'Consulta boleto por folio + correo electrónico del pasajero',
  })
  @ApiQuery({ name: 'email', required: true, type: String })
  findByCode(@Param('code') code: string, @Query('email') email: string) {
    return this.bookingsService.findByCode(code, email);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: '[ADMIN] Obtiene detalle de una reservación' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.bookingsService.findOneById(id);
  }

  @Get(':id/identity-document')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Descarga segura de documento de identidad (requiere URL firmada HMAC o JWT Admin)',
  })
  async downloadIdentityDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Headers('authorization') authHeader: string | undefined,
    @Res() res: Response,
  ) {
    let authorized = false;

    if (authHeader?.startsWith('Bearer ')) {
      try {
        const payload = await this.jwtService.verifyAsync<{ role?: string }>(
          authHeader.slice(7).trim(),
        );
        if (payload?.role === 'ADMIN') authorized = true;
      } catch {
        // Fallback to HMAC signature check
      }
    }

    if (!authorized) {
      this.bookingsService.verifyDocumentSignatureOrThrow(id, exp, sig);
    }

    const { stream, originalName, mimeType } =
      await this.bookingsService.getIdentityDocumentStream(id);

    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(originalName)}"`,
    );

    stream.pipe(res);
  }

  @Post()
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary:
      'Confirma compra atómica de asientos y valida archivo de identidad (magic bytes + S3)',
  })
  @UseInterceptors(
    FileInterceptor('identityDocument', {
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
      },
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
          return cb(
            new BadRequestException(
              'Formato de archivo no permitido. Usa JPG, PNG, WEBP o PDF (máx. 5 MB).',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  create(
    @Body() dto: CreateBookingDto,
    @UploadedFile() identityDocument?: Express.Multer.File,
  ) {
    return this.bookingsService.create(dto, identityDocument);
  }
}
