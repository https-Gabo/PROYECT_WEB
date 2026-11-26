import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LockSeatDto {
  @ApiProperty({
    description: 'Token de sesión firmado emitido por POST /api/auth/session',
  })
  @IsString()
  @IsNotEmpty({ message: 'sessionToken es requerido para reservar asientos' })
  @MaxLength(200)
  sessionToken: string;
}
