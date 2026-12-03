import { Module } from '@nestjs/common';
import { LagIdGatewayModule } from '../lagid-gateway/lagid-gateway.module';
import { ApplicationsService } from './applications.service';
import { ApplicationsController } from './applications.controller';

@Module({
  imports: [LagIdGatewayModule],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
