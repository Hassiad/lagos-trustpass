import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { BatchAuditService } from './batch-audit.service';
import { RunBatchAuditDto } from './dto/batch-audit.dto';

@ApiTags('Bulk Reconciliation (Supervisor Only)')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(StaffRole.ADMIN)
@Controller('api/batch-audits')
export class BatchAuditController {
  constructor(private readonly batchAuditService: BatchAuditService) {}

  @Post()
  @ApiOperation({
    summary:
      'Run bulk LagID verification (1–100 IDs) and persist reconciliation report',
  })
  async run(@Body() dto: RunBatchAuditDto) {
    const result = await this.batchAuditService.runBatch(dto);
    return {
      status: true,
      message: 'Batch reconciliation completed',
      data: result.run,
      telemetry: result.telemetry,
    };
  }

  @Get()
  @ApiOperation({ summary: 'List recent bulk reconciliation runs' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async list(@Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 20;
    const runs = await this.batchAuditService.listRecent(
      Number.isNaN(parsed) ? 20 : parsed,
    );
    return {
      status: true,
      data: runs,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full reconciliation details for a batch run' })
  async getOne(@Param('id') id: string) {
    const run = await this.batchAuditService.findOne(id);
    return {
      status: true,
      data: run,
    };
  }
}
