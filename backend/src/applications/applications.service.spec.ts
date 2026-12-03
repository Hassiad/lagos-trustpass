import { ConflictException, BadRequestException } from '@nestjs/common';
import { ApplicationStatus } from '@prisma/client';
import { ApplicationsService } from './applications.service';

describe('ApplicationsService', () => {
  const mockPrisma = {
    programme: { findUnique: jest.fn(), findMany: jest.fn() },
    serviceApplication: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      groupBy: jest.fn(),
    },
    auditLog: { count: jest.fn() },
    batchAuditRun: { count: jest.fn() },
    $transaction: jest.fn(),
  };

  const mockGateway = {
    lookupSingle: jest.fn(),
  };

  const mockAudit = {
    record: jest.fn(),
  };

  let service: ApplicationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApplicationsService(
      mockPrisma as never,
      mockGateway as never,
      mockAudit as never,
    );
  });

  it('blocks duplicate active applications for the same LagID and programme', async () => {
    mockGateway.lookupSingle.mockResolvedValue({
      profile: {
        lag_id: 'LAG100001',
        first_name: 'Adeola',
        last_name: 'Johnson',
        verification_status: true,
      },
      telemetry: { endpoint: '/api/v1/identity/lag/LAG100001', statusCode: 200, latencyMs: 42 },
    });
    mockPrisma.programme.findUnique.mockResolvedValue({
      id: 'prog-1',
      code: 'FOOD_RELIEF',
      name: 'Lagos Eko Food Relief Pack',
      isActive: true,
    });
    mockPrisma.serviceApplication.findFirst.mockResolvedValue({
      id: 'app-1',
      referenceNumber: 'LTP-2026-0001-ABC',
      status: ApplicationStatus.SUBMITTED,
    });

    await expect(
      service.create({ lagId: 'LAG100001', programmeCode: 'FOOD_RELIEF' }),
    ).rejects.toThrow(ConflictException);

    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'APPLICATION_DUPLICATE_BLOCKED',
        lagId: 'LAG100001',
        statusCode: 409,
      }),
    );
  });

  it('creates a service application when resident is verified and not duplicated', async () => {
    mockGateway.lookupSingle.mockResolvedValue({
      profile: {
        lag_id: 'LAG100002',
        first_name: 'Chinedu',
        last_name: 'Okafor',
        verification_status: true,
      },
      telemetry: { endpoint: '/api/v1/identity/lag/LAG100002', statusCode: 200, latencyMs: 35 },
    });
    mockPrisma.programme.findUnique.mockResolvedValue({
      id: 'prog-1',
      code: 'FOOD_RELIEF',
      name: 'Lagos Eko Food Relief Pack',
      isActive: true,
    });
    mockPrisma.serviceApplication.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb({
        ...mockPrisma,
        serviceApplication: {
          ...mockPrisma.serviceApplication,
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn().mockResolvedValue({
            id: 'app-2',
            referenceNumber: 'LTP-2026-0001-XYZ',
            lagId: 'LAG100002',
            firstName: 'Chinedu',
            lastName: 'Okafor',
            status: ApplicationStatus.SUBMITTED,
          }),
        },
      }),
    );

    const res = await service.create({
      lagId: 'LAG100002',
      programmeCode: 'FOOD_RELIEF',
      notes: 'Surulere household',
    });

    expect(res.application.referenceNumber).toBe('LTP-2026-0001-XYZ');
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'APPLICATION_SUBMITTED', statusCode: 201 }),
    );
  });

  it('rejects invalid state machine transitions', async () => {
    mockPrisma.serviceApplication.findUnique.mockResolvedValue({
      id: 'app-1',
      referenceNumber: 'LTP-2026-0001-ABC',
      status: ApplicationStatus.COMPLETED,
    });

    await expect(
      service.updateStatus('app-1', { status: ApplicationStatus.SUBMITTED }),
    ).rejects.toThrow(BadRequestException);
  });
});
