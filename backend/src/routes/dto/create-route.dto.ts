import {
  IsString,
  IsNotEmpty,
  IsNumber,
  Min,
  MaxLength,
  IsOptional,
  IsArray,
  Matches,
  IsUUID,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRouteDto {
  @ApiProperty({ example: 'Jalisco' })
  @IsString()
  @IsNotEmpty({ message: 'El estado de origen es obligatorio' })
  @MaxLength(120)
  originState: string;

  @ApiProperty({ example: 'GDL' })
  @IsString()
  @IsNotEmpty({ message: 'El código de origen es obligatorio' })
  @MaxLength(10)
  originCode: string;

  @ApiProperty({ example: 'Querétaro' })
  @IsString()
  @IsNotEmpty({ message: 'El estado de destino es obligatorio' })
  @MaxLength(120)
  destinationState: string;

  @ApiProperty({ example: 'QRO' })
  @IsString()
  @IsNotEmpty({ message: 'El código de destino es obligatorio' })
  @MaxLength(10)
  destinationCode: string;

  @ApiProperty({ example: 920 })
  @Type(() => Number)
  @IsNumber({}, { message: 'El precio debe ser un número válido' })
  @Min(50, { message: 'El precio mínimo es de $50 MXN' })
  basePrice: number;

  @ApiProperty({ example: 240 })
  @Type(() => Number)
  @IsNumber({}, { message: 'La duración en minutos debe ser un número válido' })
  @Min(30, { message: 'La duración mínima es de 30 minutos' })
  durationMinutes: number;

  @ApiPropertyOptional({ example: 350 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(10)
  distanceKm?: number;

  @ApiPropertyOptional({ example: 'Ejecutivo Plus' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  serviceClass?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @ApiPropertyOptional({
    description: 'UUID de configuración de cabina (BusLayout)',
  })
  @IsOptional()
  @IsUUID('4')
  busLayoutId?: string;

  @ApiPropertyOptional({ example: ['08:00', '14:30', '21:00'] })
  @IsOptional()
  @IsArray()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    each: true,
    message: 'Cada horario debe tener formato HH:MM',
  })
  departureHours?: string[];
}
