import { Body, Controller, Get, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateBadgeDto } from './dto/badge.dto';
import { GamificationService } from './gamification.service';

@Controller()
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @Get('gamification/me')
  getProfile(@CurrentUser('userId') userId: number) {
    return this.gamificationService.getProfile(userId);
  }

  @Get('gamification/me/exp-log')
  getExpLog(@CurrentUser('userId') userId: number) {
    return this.gamificationService.getExpLog(userId);
  }

  @Get('badges')
  listBadges() {
    return this.gamificationService.listBadgeDefinitions();
  }

  @Post('badges')
  @Roles('admin')
  createBadge(@Body() dto: CreateBadgeDto) {
    return this.gamificationService.createBadge(dto);
  }
}
