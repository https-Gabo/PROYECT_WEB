import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SessionTokenService } from './session-token.service';

describe('SessionTokenService (HMAC Sessions & Signed Document URLs)', () => {
  let service: SessionTokenService;

  beforeEach(() => {
    const mockConfig = {
      get: jest.fn().mockReturnValue('super-secret-enterprise-hmac-key-2026'),
    } as unknown as ConfigService;
    service = new SessionTokenService(mockConfig);
  });

  it('issues and verifies a valid HMAC session token', () => {
    const { sessionId, sessionToken } = service.issueSessionToken();
    expect(sessionId).toMatch(/^usr-/);
    expect(service.verifySessionToken(sessionToken)).toBe(sessionId);
  });

  it('rejects a forged or tampered session token', () => {
    const { sessionToken } = service.issueSessionToken();
    const tampered = sessionToken.slice(0, -4) + 'AAAA';
    expect(() => service.verifySessionToken(tampered)).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects raw unsigned sessionIds (IDOR protection)', () => {
    expect(() => service.verifySessionToken('usr-12345678')).toThrow(
      UnauthorizedException,
    );
  });

  it('signs and verifies short-lived document download access', () => {
    const bookingId = '11111111-1111-4111-8111-111111111111';
    const { exp, sig } = service.signDocumentAccess(bookingId, 300);
    expect(service.verifyDocumentAccess(bookingId, exp, sig)).toBe(true);
    expect(service.verifyDocumentAccess('other-booking-id', exp, sig)).toBe(
      false,
    );
  });

  it('rejects expired document signatures', () => {
    const bookingId = '11111111-1111-4111-8111-111111111111';
    const { exp, sig } = service.signDocumentAccess(bookingId, -10);
    expect(service.verifyDocumentAccess(bookingId, exp, sig)).toBe(false);
  });
});
