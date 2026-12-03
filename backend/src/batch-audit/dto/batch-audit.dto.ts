import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class RunBatchAuditDto {
  @ApiPropertyOptional({ example: 'Surulere Ward Food Relief Roster' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ example: 'FOOD_RELIEF' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  programmeCode?: string;

  @ApiProperty({
    description: '1 to 100 LagIDs to verify in a batch',
    example: ['LAG100001', 'LAG100002', 'LAG999999', 'not-an-id'],
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  lagIds!: string[];
}
