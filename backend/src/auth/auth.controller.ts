import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  AuthenticatedStaff,
  CurrentUser,
} from './decorators/current-user.decorator';

@ApiTags('Staff Authentication')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiOperation({ summary: 'Authenticate agency/admin staff and issue JWT' })
  async login(@Body() dto: LoginDto) {
    const data = await this.authService.login(dto);
    return {
      status: true,
      message: 'Authentication successful',
      data,
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Get currently authenticated staff profile' })
  me(@CurrentUser() user: AuthenticatedStaff) {
    return {
      status: true,
      data: user,
    };
  }
}
