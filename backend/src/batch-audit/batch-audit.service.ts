import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LagIdGatewayService } from '../lagid-gateway/lagid-gateway.service';
import { RunBatchAuditDto } from './dto/batch-audit.dto';

@Injectable()
export class BatchAuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lagIdGateway: LagIdGatewayService,
  ) {}

  async runBatch(dto: RunBatchAuditDto) {
    const { data, telemetry } = await this.lagIdGateway.lookupBatch(
      dto.lagIds,
      'BULK_AUDIT_DESK',
    );

    const run = await this.prisma.$transaction(async (tx) => {
      const count = await tx.batchAuditRun.count();
      const seq = String(count + 1).padStart(4, '0');
      const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
      const batchCode = `BAT-2026-${seq}-${rand}`;

      return tx.batchAuditRun.create({
        data: {
          batchCode,
          title: dto.title?.trim() || `Bulk Reconciliation #${seq}`,
          programmeCode: dto.programmeCode?.trim().toUpperCase() || null,
          requestedCount: data.requested_count,
          foundCount: data.found_count,
          notFoundCount: data.not_found_count,
          invalidCount: data.invalid_count,
          latencyMs: telemetry.latencyMs,
          resultsJson: data.results as unknown as Prisma.InputJsonValue,
        },
      });
    });

    return {
      run,
      batchData: data,
      telemetry,
    };
  }

  async listRecent(limit = 20) {
    return this.prisma.batchAuditRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 50),
      select: {
        id: true,
        batchCode: true,
        title: true,
        programmeCode: true,
        requestedCount: true,
        foundCount: true,
        notFoundCount: true,
        invalidCount: true,
        latencyMs: true,
        createdAt: true,
      },
    });
  }

  async findOne(id: string) {
    const run = await this.prisma.batchAuditRun.findUnique({ where: { id } });
    if (!run) {
      throw new NotFoundException(`Batch audit run "${id}" not found.`);
    }
    return run;
  }
}
