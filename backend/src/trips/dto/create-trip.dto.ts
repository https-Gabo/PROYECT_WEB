import {
  IsUUID,
  IsISO8601,
  IsOptional,
  IsString,
  IsNumber,
  Min,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateTripDto {
  @IsUUID()
  routeId: string;

  @IsISO8601({}, { message: 'La fecha y hora de salida debe ser válida (ISO 8601)' })
  departureTime: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  busUnit?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(50)
  price?: number;
}
