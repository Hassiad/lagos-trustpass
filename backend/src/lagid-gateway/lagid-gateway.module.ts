import { Module } from '@nestjs/common';
import { LagIdGatewayService } from './lagid-gateway.service';
import { LagIdGatewayController } from './lagid-gateway.controller';

@Module({
  controllers: [LagIdGatewayController],
  providers: [LagIdGatewayService],
  exports: [LagIdGatewayService],
})
export class LagIdGatewayModule {}
