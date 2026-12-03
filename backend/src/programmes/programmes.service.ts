import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProgrammesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllActive() {
    return this.prisma.programme.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }
}
