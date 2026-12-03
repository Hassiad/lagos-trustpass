import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { LagIdGatewayService } from './lagid-gateway.service';
import { BatchLookupDto, ListDirectoryQueryDto } from './dto/lagid.dto';

@ApiTags('LagID Gateway (BFF Proxy)')
@Controller('api/lagid')
export class LagIdGatewayController {
  constructor(private readonly gateway: LagIdGatewayService) {}

  @Get('directory')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(StaffRole.ADMIN, StaffRole.REVIEWER)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: '[Staff] List active mock residents from LagID sandbox (paginated)',
  })
  async listDirectory(@Query() query: ListDirectoryQueryDto) {
    const result = await this.gateway.listDirectory(query.page, query.limit);
    return {
      status: true,
      message: 'Sandbox directory retrieved',
      data: result.data,
      telemetry: result.telemetry,
    };
  }

  @Get('verify/:lagId')
  @ApiOperation({
    summary: 'Verify a single resident LagID via server-side BFF proxy',
  })
  @ApiParam({ name: 'lagId', example: 'LAG100001' })
  async verifySingle(@Param('lagId') lagId: string) {
    const result = await this.gateway.lookupSingle(lagId);
    return {
      status: true,
      message: 'Resident verified against LagID sandbox',
      data: result.profile,
      telemetry: result.telemetry,
    };
  }

  @Post('batch')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(StaffRole.ADMIN)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: '[Supervisor] Batch verify 1–100 LagIDs against LagID sandbox',
  })
  async verifyBatch(@Body() dto: BatchLookupDto) {
    const result = await this.gateway.lookupBatch(dto.lag_ids);
    return {
      status: true,
      message: 'Batch verification completed',
      data: result.data,
      telemetry: result.telemetry,
    };
  }
}
