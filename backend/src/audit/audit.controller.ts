import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuditService } from './audit.service';

@ApiTags('Audit Trail (Supervisor Only)')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(StaffRole.ADMIN)
@Controller('api/audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({
    summary: 'Retrieve paginated immutable verification & workflow audit logs',
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'action', required: false, type: String })
  async list(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('action') action?: string,
  ) {
    const parsedPage = page ? parseInt(page, 10) : 0;
    const parsedLimit = limit ? parseInt(limit, 10) : 10;
    const result = await this.auditService.findPaginated(
      Number.isNaN(parsedPage) ? 0 : parsedPage,
      Number.isNaN(parsedLimit) ? 10 : parsedLimit,
      action?.trim() || undefined,
    );
    return {
      status: true,
      data: result,
    };
  }
}
