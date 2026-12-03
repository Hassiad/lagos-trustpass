import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ApplicationStatus } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateApplicationDto {
  @ApiProperty({ example: 'LAG100001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  lagId!: string;

  @ApiProperty({ example: 'FOOD_RELIEF' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  programmeCode!: string;

  @ApiPropertyOptional({ example: 'Household support request for Surulere LGA' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateApplicationStatusDto {
  @ApiProperty({ enum: ApplicationStatus, example: ApplicationStatus.APPROVED })
  @IsEnum(ApplicationStatus)
  status!: ApplicationStatus;

  @ApiPropertyOptional({ example: 'Verified and approved for cycle disbursement' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNotes?: string;

  @ApiPropertyOptional({ example: 'Ismail Hassan (Supervisor)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reviewedBy?: string;
}
