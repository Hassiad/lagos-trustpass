import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ListDirectoryQueryDto {
  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  page = 0;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

export class BatchLookupDto {
  @ApiProperty({
    description: 'Array of 1 to 100 LagIDs to verify in a single batch',
    example: ['LAG100001', 'LAG100002', 'LAG999999', 'not-an-id'],
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'Provide at least 1 LagID in lag_ids' })
  @ArrayMaxSize(100, { message: 'Batch limit is 100 LagIDs per request' })
  @IsString({ each: true })
  lag_ids!: string[];
}
