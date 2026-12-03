import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { scryptSync, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
  ) {}

  private verifyPassword(password: string, storedHash: string): boolean {
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;
    const derived = scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return timingSafeEqual(derived, storedBuf);
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const staff = await this.prisma.staffUser.findUnique({ where: { email } });

    if (
      !staff ||
      !staff.isActive ||
      !this.verifyPassword(dto.password, staff.passwordHash)
    ) {
      await this.audit.record({
        action: 'STAFF_LOGIN_FAILED',
        actor: email,
        statusCode: 401,
        details: { reason: 'Invalid credentials or inactive account' },
      });
      throw new UnauthorizedException('Invalid email or password.');
    }

    await this.prisma.staffUser.update({
      where: { id: staff.id },
      data: { lastLoginAt: new Date() },
    });

    const payload = {
      sub: staff.id,
      email: staff.email,
      fullName: staff.fullName,
      department: staff.department,
      role: staff.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    await this.audit.record({
      action: 'STAFF_LOGIN_SUCCESS',
      actor: staff.fullName,
      statusCode: 200,
      details: { role: staff.role, email: staff.email },
    });

    return {
      accessToken,
      user: {
        id: staff.id,
        email: staff.email,
        fullName: staff.fullName,
        department: staff.department,
        role: staff.role,
      },
    };
  }
}
