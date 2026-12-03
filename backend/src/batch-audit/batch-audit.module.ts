import { Module } from '@nestjs/common';
import { LagIdGatewayModule } from '../lagid-gateway/lagid-gateway.module';
import { BatchAuditService } from './batch-audit.service';
import { BatchAuditController } from './batch-audit.controller';

@Module({
  imports: [LagIdGatewayModule],
  controllers: [BatchAuditController],
  providers: [BatchAuditService],
})
export class BatchAuditModule {}
