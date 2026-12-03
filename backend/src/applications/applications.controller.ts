import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ApplicationStatus, StaffRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  AuthenticatedStaff,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { ApplicationsService } from './applications.service';
import {
  CreateApplicationDto,
  UpdateApplicationStatusDto,
} from './dto/applications.dto';

@ApiTags('Service Applications')
@Controller('api/applications')
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post()
  @ApiOperation({
    summary:
      'Verify LagID live and submit a service application with duplicate protection',
  })
  async create(@Body() dto: CreateApplicationDto) {
    const result = await this.applicationsService.create(dto);
    return {
      status: true,
      message: 'Service application submitted successfully',
      data: result.application,
      telemetry: result.telemetry,
    };
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(StaffRole.ADMIN, StaffRole.REVIEWER)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: '[Staff] List service applications for review queue' })
  @ApiQuery({ name: 'status', required: false, enum: ApplicationStatus })
  @ApiQuery({ name: 'programmeCode', required: false, type: String })
  async list(
    @Query('status') status?: ApplicationStatus,
    @Query('programmeCode') programmeCode?: string,
  ) {
    const items = await this.applicationsService.findAll({
      status,
      programmeCode,
    });
    return {
      status: true,
      data: items,
    };
  }

  @Get('paginated')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(StaffRole.ADMIN, StaffRole.REVIEWER)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary:
      '[Staff] Retrieve paginated, searchable, filterable service applications',
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: ApplicationStatus })
  @ApiQuery({ name: 'programmeCode', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  async listPaginated(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: ApplicationStatus,
    @Query('programmeCode') programmeCode?: string,
    @Query('search') search?: string,
  ) {
    const parsedPage = page ? parseInt(page, 10) : 0;
    const parsedLimit = limit ? parseInt(limit, 10) : 10;
    const data = await this.applicationsService.findPaginated({
      page: Number.isNaN(parsedPage) ? 0 : parsedPage,
      limit: Number.isNaN(parsedLimit) ? 10 : parsedLimit,
      status: status || undefined,
      programmeCode: programmeCode?.trim() || undefined,
      search: search?.trim() || undefined,
    });
    return {
      status: true,
      data,
    };
  }

  @Get('metrics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(StaffRole.ADMIN, StaffRole.REVIEWER)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: '[Staff] Get aggregated dashboard metrics & programme stats' })
  async metrics() {
    const data = await this.applicationsService.getDashboardMetrics();
    return {
      status: true,
      data,
    };
  }

  @Get('track/:query')
  @ApiOperation({
    summary: 'Track application status by Reference Number or LagID',
  })
  async track(@Param('query') query: string) {
    const items = await this.applicationsService.track(query);
    return {
      status: true,
      data: items,
    };
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(StaffRole.ADMIN, StaffRole.REVIEWER)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: '[Staff] Transition application workflow status' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateApplicationStatusDto,
    @CurrentUser() user: AuthenticatedStaff,
  ) {
    if (
      user.role === StaffRole.REVIEWER &&
      dto.status !== ApplicationStatus.UNDER_REVIEW
    ) {
      throw new ForbiddenException(
        'Case Reviewers can only move applications to UNDER_REVIEW. Final approval, completion, or rejection requires a Supervisor (ADMIN).',
      );
    }

    const updated = await this.applicationsService.updateStatus(id, {
      ...dto,
      reviewedBy: user.fullName,
    });
    return {
      status: true,
      message: `Application ${updated.referenceNumber} updated to ${updated.status}`,
      data: updated,
    };
  }
}
