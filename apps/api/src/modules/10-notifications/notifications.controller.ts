import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UpdateNotificationPreferenceDto } from './dto/notification.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('mine')
  listMine(
    @CurrentUser('userId') userId: number,
    @Query('isRead') isRead?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.notificationsService.listMine(
      userId,
      isRead === undefined ? undefined : isRead === 'true',
      page ? Number(page) : undefined,
      limit ? Number(limit) : undefined,
    );
  }

  @Patch(':id/read')
  markRead(@Param('id') id: string, @CurrentUser('userId') userId: number) {
    return this.notificationsService.markRead(Number(id), userId);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  async markAllRead(@CurrentUser('userId') userId: number) {
    await this.notificationsService.markAllRead(userId);
  }

  @Get('preferences/mine')
  listPreferences(@CurrentUser('userId') userId: number) {
    return this.notificationsService.listPreferences(userId);
  }

  @Patch('preferences/:type')
  upsertPreference(
    @Param('type') type: string,
    @CurrentUser('userId') userId: number,
    @Body() dto: UpdateNotificationPreferenceDto,
  ) {
    return this.notificationsService.upsertPreference(userId, type, dto);
  }
}
