import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';

@Injectable()
export class SessionTokenService {
  private readonly secret: string;

  constructor(private readonly configService: ConfigService) {
    this.secret = this.configService.get<string>(
      'SESSION_SECRET',
      'dev-fallback-session-secret-change-me',
    );
  }

  /**
   * Issues a cryptographically signed session token: usr-<uuid>.<hmac>
   */
  issueSessionToken(): { sessionToken: string; sessionId: string } {
    const sessionId = `usr-${randomUUID()}`;
    const sig = this.sign(sessionId);
    return {
      sessionId,
      sessionToken: `${sessionId}.${sig}`,
    };
  }

  /**
   * Verifies HMAC signature of a session token and returns the canonical sessionId.
   */
  verifySessionToken(token: string): string {
    if (!token || typeof token !== 'string') {
      throw new UnauthorizedException('Token de sesión faltante.');
    }

    const parts = token.split('.');
    if (parts.length !== 2) {
      throw new UnauthorizedException('Formato de token de sesión inválido.');
    }

    const [sessionId, providedSig] = parts;
    if (!sessionId.startsWith('usr-') || sessionId.length > 64) {
      throw new UnauthorizedException('Identificador de sesión inválido.');
    }

    const expectedSig = this.sign(sessionId);
    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');

    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new UnauthorizedException(
        'Firma de sesión inválida. Recarga la página para obtener una nueva sesión.',
      );
    }

    return sessionId;
  }

  /**
   * Generates a short-lived HMAC signed query string for secure identity document retrieval.
   */
  signDocumentAccess(
    bookingId: string,
    ttlSeconds = 900,
  ): { exp: number; sig: string; queryString: string } {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const sig = this.sign(`doc:${bookingId}:${exp}`);
    return {
      exp,
      sig,
      queryString: `exp=${exp}&sig=${sig}`,
    };
  }

  verifyDocumentAccess(bookingId: string, exp: number, sig: string): boolean {
    if (!exp || !sig || Number.isNaN(exp)) return false;
    if (Math.floor(Date.now() / 1000) > exp) return false;

    const expectedSig = this.sign(`doc:${bookingId}:${exp}`);
    const providedBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');

    return (
      providedBuf.length === expectedBuf.length &&
      timingSafeEqual(providedBuf, expectedBuf)
    );
  }

  private sign(payload: string): string {
    return createHmac('sha256', this.secret)
      .update(payload)
      .digest('base64url');
  }
}
