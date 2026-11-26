import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { timingSafeEqual } from 'crypto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<{
    accessToken: string;
    user: { email: string; role: 'ADMIN' };
  }> {
    const adminEmail = this.configService
      .get<string>('ADMIN_EMAIL', '')
      .trim()
      .toLowerCase();
    const adminPassword = this.configService.get<string>('ADMIN_PASSWORD', '');

    const emailMatch = dto.email.trim().toLowerCase() === adminEmail;
    const passBuf = Buffer.from(dto.password, 'utf8');
    const expectedBuf = Buffer.from(adminPassword, 'utf8');
    const passwordMatch =
      passBuf.length === expectedBuf.length &&
      timingSafeEqual(passBuf, expectedBuf);

    if (!emailMatch || !passwordMatch) {
      throw new UnauthorizedException('Credenciales administrativas inválidas.');
    }

    const payload = {
      sub: 'admin-chihuahuenos',
      email: adminEmail,
      role: 'ADMIN' as const,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    return {
      accessToken,
      user: { email: adminEmail, role: 'ADMIN' },
    };
  }
}
