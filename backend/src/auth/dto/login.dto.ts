import { IsEmail, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'admin@chihuahuenos.mx' })
  @IsEmail({}, { message: 'Ingresa un correo válido.' })
  email: string;

  @ApiProperty({ example: 'AdminChihuahuenos2026!' })
  @IsString()
  @MinLength(6, { message: 'La contraseña es requerida.' })
  password: string;
}
