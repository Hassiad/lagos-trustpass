import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface RecordAuditParams {
  action: string;
  actor?: string;
  lagId?: string;
  referenceNumber?: string;
  statusCode?: number;
  latencyMs?: number;
  details?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(params: RecordAuditParams): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: params.action,
          actor: params.actor ?? 'SYSTEM',
          lagId: params.lagId,
          referenceNumber: params.referenceNumber,
          statusCode: params.statusCode,
          latencyMs: params.latencyMs,
          details: (params.details ?? undefined) as
            | Prisma.InputJsonValue
            | undefined,
        },
      });
    } catch (err) {
      this.logger.error('Failed to persist audit log', err);
    }
  }

  async findPaginated(page = 0, limit = 10, action?: string) {
    const safePage = Math.max(page, 0);
    const safeLimit = Math.min(Math.max(limit, 1), 50);
    const where = action ? { action } : undefined;

    const [items, totalElements] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: safePage * safeLimit,
        take: safeLimit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      items,
      page: safePage,
      limit: safeLimit,
      totalElements,
      totalPages: Math.max(Math.ceil(totalElements / safeLimit), 1),
    };
  }
}
