import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LagIdGatewayService } from '../lagid-gateway/lagid-gateway.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateApplicationDto,
  UpdateApplicationStatusDto,
} from './dto/applications.dto';

const ALLOWED_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  SUBMITTED: [
    ApplicationStatus.UNDER_REVIEW,
    ApplicationStatus.APPROVED,
    ApplicationStatus.REJECTED,
  ],
  UNDER_REVIEW: [
    ApplicationStatus.APPROVED,
    ApplicationStatus.REJECTED,
  ],
  APPROVED: [
    ApplicationStatus.COMPLETED,
    ApplicationStatus.REJECTED,
  ],
  COMPLETED: [],
  REJECTED: [],
};

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lagIdGateway: LagIdGatewayService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateApplicationDto) {
    const normalizedLagId = dto.lagId.trim().toUpperCase();

    // 1. Verify resident live against LagID Sandbox API
    const { profile, telemetry } = await this.lagIdGateway.lookupSingle(
      normalizedLagId,
      'APPLICATION_SUBMISSION',
    );

    if (!profile.verification_status) {
      throw new BadRequestException({
        message: `Resident ${normalizedLagId} does not have an active verification status.`,
      });
    }

    // 2. Validate programme exists and is active
    const programme = await this.prisma.programme.findUnique({
      where: { code: dto.programmeCode.trim().toUpperCase() },
    });

    if (!programme || !programme.isActive) {
      throw new NotFoundException(
        `Programme "${dto.programmeCode}" was not found or is inactive.`,
      );
    }

    // 3. Enforce duplicate-application guard per verified LagID + Programme
    const existing = await this.prisma.serviceApplication.findFirst({
      where: {
        lagId: profile.lag_id,
        programmeId: programme.id,
        status: {
          in: [
            ApplicationStatus.SUBMITTED,
            ApplicationStatus.UNDER_REVIEW,
            ApplicationStatus.APPROVED,
            ApplicationStatus.COMPLETED,
          ],
        },
      },
      include: { programme: true },
    });

    if (existing) {
      await this.audit.record({
        action: 'APPLICATION_DUPLICATE_BLOCKED',
        actor: 'DUPLICATE_GUARD',
        lagId: profile.lag_id,
        referenceNumber: existing.referenceNumber,
        statusCode: 409,
        details: {
          programmeCode: programme.code,
          existingStatus: existing.status,
        },
      });

      throw new ConflictException({
        message: `Duplicate application blocked: ${profile.first_name} ${profile.last_name} (${profile.lag_id}) already has an active/completed application (${existing.referenceNumber}) for ${programme.name}.`,
        details: {
          existingReference: existing.referenceNumber,
          existingStatus: existing.status,
          programmeName: programme.name,
        },
      });
    }

    // 4. Create application inside a transaction with unique reference number
    const created = await this.prisma.$transaction(async (tx) => {
      const count = await tx.serviceApplication.count();
      const seq = String(count + 1).padStart(4, '0');
      const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
      const referenceNumber = `LTP-2026-${seq}-${rand}`;

      return tx.serviceApplication.create({
        data: {
          referenceNumber,
          lagId: profile.lag_id,
          firstName: profile.first_name,
          lastName: profile.last_name,
          verificationStatus: Boolean(profile.verification_status),
          programmeId: programme.id,
          status: ApplicationStatus.SUBMITTED,
          notes: dto.notes?.trim() || null,
        },
        include: { programme: true },
      });
    });

    await this.audit.record({
      action: 'APPLICATION_SUBMITTED',
      actor: 'RESIDENT_PORTAL',
      lagId: created.lagId,
      referenceNumber: created.referenceNumber,
      statusCode: 201,
      details: {
        programmeCode: programme.code,
        programmeName: programme.name,
      },
    });

    return {
      application: created,
      telemetry,
    };
  }

  async findAll(filters?: { status?: ApplicationStatus; programmeCode?: string }) {
    return this.prisma.serviceApplication.findMany({
      where: {
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.programmeCode
          ? { programme: { code: filters.programmeCode.trim().toUpperCase() } }
          : {}),
      },
      include: { programme: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findPaginated(params: {
    page?: number;
    limit?: number;
    status?: ApplicationStatus;
    programmeCode?: string;
    search?: string;
  }) {
    const safePage = Math.max(params.page ?? 0, 0);
    const safeLimit = Math.min(Math.max(params.limit ?? 10, 1), 50);
    const q = params.search?.trim();

    const where = {
      ...(params.status ? { status: params.status } : {}),
      ...(params.programmeCode
        ? { programme: { code: params.programmeCode.trim().toUpperCase() } }
        : {}),
      ...(q
        ? {
            OR: [
              { referenceNumber: { contains: q, mode: 'insensitive' as const } },
              { lagId: { contains: q, mode: 'insensitive' as const } },
              { firstName: { contains: q, mode: 'insensitive' as const } },
              { lastName: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [items, totalElements] = await Promise.all([
      this.prisma.serviceApplication.findMany({
        where,
        include: { programme: true },
        orderBy: { createdAt: 'desc' },
        skip: safePage * safeLimit,
        take: safeLimit,
      }),
      this.prisma.serviceApplication.count({ where }),
    ]);

    return {
      items,
      page: safePage,
      limit: safeLimit,
      totalElements,
      totalPages: Math.max(Math.ceil(totalElements / safeLimit), 1),
    };
  }

  async track(query: string) {
    const q = query.trim().toUpperCase();
    if (!q) {
      throw new BadRequestException('Provide a Reference Number or LagID');
    }

    const byRef = await this.prisma.serviceApplication.findUnique({
      where: { referenceNumber: q },
      include: { programme: true },
    });
    if (byRef) {
      return [byRef];
    }

    const byLagId = await this.prisma.serviceApplication.findMany({
      where: { lagId: q },
      include: { programme: true },
      orderBy: { createdAt: 'desc' },
    });

    if (byLagId.length === 0) {
      throw new NotFoundException(
        `No service applications found for "${query.trim()}".`,
      );
    }

    return byLagId;
  }

  async updateStatus(id: string, dto: UpdateApplicationStatusDto) {
    const existing = await this.prisma.serviceApplication.findUnique({
      where: { id },
      include: { programme: true },
    });

    if (!existing) {
      throw new NotFoundException(`Application "${id}" not found.`);
    }

    const allowed = ALLOWED_TRANSITIONS[existing.status];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Invalid status transition from ${existing.status} to ${dto.status}. Allowed: ${allowed.join(', ') || 'none (terminal state)'}`,
      );
    }

    const updated = await this.prisma.serviceApplication.update({
      where: { id },
      data: {
        status: dto.status,
        reviewNotes:
          dto.reviewNotes?.trim() ||
          (dto.status === ApplicationStatus.REJECTED
            ? null
            : existing.reviewNotes),
        reviewedBy: dto.reviewedBy?.trim() || 'Admin Reviewer',
        reviewedAt: new Date(),
      },
      include: { programme: true },
    });

    await this.audit.record({
      action: 'APPLICATION_STATUS_UPDATED',
      actor: updated.reviewedBy || 'ADMIN',
      lagId: updated.lagId,
      referenceNumber: updated.referenceNumber,
      statusCode: 200,
      details: {
        fromStatus: existing.status,
        toStatus: updated.status,
        reviewNotes: updated.reviewNotes,
      },
    });

    return updated;
  }

  async getDashboardMetrics() {
    const [
      totalApplications,
      uniqueResidents,
      duplicatesBlocked,
      batchRunsCount,
      statusGroups,
      programmes,
    ] = await Promise.all([
      this.prisma.serviceApplication.count(),
      this.prisma.serviceApplication.findMany({
        distinct: ['lagId'],
        select: { lagId: true },
      }),
      this.prisma.auditLog.count({
        where: { action: 'APPLICATION_DUPLICATE_BLOCKED' },
      }),
      this.prisma.batchAuditRun.count(),
      this.prisma.serviceApplication.groupBy({
        by: ['status'],
        _count: { status: true },
      }),
      this.prisma.programme.findMany({
        include: {
          _count: { select: { applications: true } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const byStatus: Record<string, number> = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      APPROVED: 0,
      COMPLETED: 0,
      REJECTED: 0,
    };
    for (const g of statusGroups) {
      byStatus[g.status] = g._count.status;
    }

    return {
      totalApplications,
      uniqueVerifiedResidents: uniqueResidents.length,
      duplicatesBlocked,
      batchRunsCount,
      byStatus,
      byProgramme: programmes.map((p) => ({
        code: p.code,
        name: p.name,
        category: p.category,
        count: p._count.applications,
      })),
    };
  }
}
