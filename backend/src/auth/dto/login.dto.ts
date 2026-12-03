import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'supervisor@lagostrustpass.gov.ng' })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({ example: 'TrustPass@2026!' })
  @IsString()
  @MinLength(6)
  password!: string;
}
