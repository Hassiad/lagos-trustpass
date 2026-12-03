import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LagIdGatewayService } from './lagid-gateway.service';

describe('LagIdGatewayService', () => {
  const mockConfig = {
    get: jest.fn((key: string) => {
      if (key === 'LAGID_API_BASE_URL') {
        return 'https://hackathon-api.dev.identikosharedsolutions.com';
      }
      if (key === 'LAG_API_KEY') return 'test_key';
      if (key === 'LAGID_TIMEOUT_MS') return '5000';
      return undefined;
    }),
  } as unknown as ConfigService;

  const mockAudit = { record: jest.fn() };

  it('rejects empty LagID before calling upstream API', async () => {
    const service = new LagIdGatewayService(mockConfig, mockAudit as never);
    await expect(service.lookupSingle('   ')).rejects.toThrow(
      BadRequestException,
    );
  });
});
