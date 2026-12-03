import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { StaffRole } from '@prisma/client';

export interface AuthenticatedStaff {
  sub: string;
  email: string;
  fullName: string;
  department: string;
  role: StaffRole;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedStaff => {
    const request = ctx
      .switchToHttp()
      .getRequest<{ user: AuthenticatedStaff }>();
    return request.user;
  },
);
