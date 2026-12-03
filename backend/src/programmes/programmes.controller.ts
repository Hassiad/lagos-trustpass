import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProgrammesService } from './programmes.service';

@ApiTags('Programmes')
@Controller('api/programmes')
export class ProgrammesController {
  constructor(private readonly programmesService: ProgrammesService) {}

  @Get()
  @ApiOperation({ summary: 'List active Lagos State service programmes' })
  async list() {
    const programmes = await this.programmesService.findAllActive();
    return {
      status: true,
      data: programmes,
    };
  }
}
