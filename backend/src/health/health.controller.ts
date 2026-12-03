import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Health')
@Controller('api/health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness and PostgreSQL readiness check' })
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: true,
      service: 'lagos-trustpass-api',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  }
}
