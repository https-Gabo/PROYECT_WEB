import { Controller, Post, Get, Body, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { SessionTokenService } from './session-token.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard, AuthUserPayload } from './guards/jwt-auth.guard';

@ApiTags('Autenticación y Sesiones')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionTokenService: SessionTokenService,
  ) {}

  @Post('session')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Emite un token de sesión firmado (HMAC) para bloqueo seguro de asientos',
  })
  createSession() {
    return this.sessionTokenService.issueSessionToken();
  }

  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Inicio de sesión administrativo (JWT)' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verifica sesión administrativa actual' })
  me(@Req() req: { user: AuthUserPayload }) {
    return { user: req.user };
  }
}
