import {
  IsUUID,
  IsString,
  IsEmail,
  IsNotEmpty,
  IsArray,
  ArrayMinSize,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CreateBookingDto {
  @ApiProperty()
  @IsUUID('4', { message: 'El ID de la salida es inválido' })
  tripId: string;

  @ApiProperty({ type: [String] })
  @Transform(({ value }) => {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      }
    }
    return [];
  })
  @IsArray({ message: 'Debes seleccionar al menos un asiento' })
  @ArrayMinSize(1, { message: 'Debes seleccionar al menos un asiento' })
  @IsUUID('4', { each: true, message: 'ID de asiento inválido' })
  seatIds: string[];

  @ApiProperty({
    description: 'Token de sesión firmado emitido por POST /api/auth/session',
  })
  @IsString()
  @IsNotEmpty({ message: 'sessionToken es requerido' })
  @MaxLength(200)
  sessionToken: string;

  @ApiProperty({ example: 'Sofía Hernández López' })
  @IsString()
  @IsNotEmpty({ message: 'El nombre completo del pasajero es obligatorio' })
  @MaxLength(160)
  passengerName: string;

  @ApiProperty({ example: 'sofia@ejemplo.mx' })
  @IsEmail({}, { message: 'Ingresa un correo electrónico válido' })
  @MaxLength(160)
  passengerEmail: string;

  @ApiProperty({ example: '6141234567' })
  @IsString()
  @IsNotEmpty({ message: 'El número de teléfono es obligatorio' })
  @MaxLength(30)
  passengerPhone: string;
}
