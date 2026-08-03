import { Controller, Get, Post, Query, Body, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AnalyticsService } from './analytics.service';
import { TrackPageviewDto } from './dto/track-pageview.dto';

@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  // Guests (never logged in) generate traffic too, and tracking must never block
  // rendering — so this route skips JwtAuthGuard/TenantGuard entirely and instead
  // best-effort decodes whatever bearer token is present to attribute the view.
  @Public()
  @Post('pageview')
  async track(@Body() dto: TrackPageviewDto, @Req() req: Request) {
    const userId = await this.extractUserId(req);
    await this.analyticsService.track(dto, userId);
    return { ok: true };
  }

  @Get('summary')
  @Roles('admin')
  summary(@Query('days') days?: string) {
    return this.analyticsService.summary(days ? Number(days) : undefined);
  }

  @Get('daily')
  @Roles('admin')
  daily(@Query('days') days?: string) {
    return this.analyticsService.dailySeries(days ? Number(days) : undefined);
  }

  @Get('top-pages')
  @Roles('admin')
  topPages(@Query('days') days?: string, @Query('limit') limit?: string) {
    return this.analyticsService.topPages(days ? Number(days) : undefined, limit ? Number(limit) : undefined);
  }

  @Get('devices')
  @Roles('admin')
  devices(@Query('days') days?: string) {
    return this.analyticsService.deviceBreakdown(days ? Number(days) : undefined);
  }

  @Get('funnel')
  @Roles('admin')
  funnel(@Query('days') days?: string) {
    return this.analyticsService.funnel(days ? Number(days) : undefined);
  }

  private async extractUserId(req: Request): Promise<number | null> {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) return null;
    try {
      const payload = await this.jwtService.verifyAsync(authHeader.slice(7), {
        secret: this.configService.get<string>('jwt.accessSecret'),
      });
      return typeof payload?.sub === 'number' ? payload.sub : null;
    } catch {
      return null;
    }
  }
}
