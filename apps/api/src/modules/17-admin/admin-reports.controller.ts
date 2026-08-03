import { Controller, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminReportsService } from './admin-reports.service';

@Controller('admin/reports')
@Roles('admin')
export class AdminReportsController {
  constructor(private readonly service: AdminReportsService) {}

  @Get('comments')
  listComments(@Query('onlyHidden') onlyHidden?: string) {
    return this.service.listComments(onlyHidden === undefined ? undefined : onlyHidden === 'true');
  }

  @Patch('comments/:id/hide')
  hideComment(@Param('id', ParseIntPipe) id: number) {
    return this.service.setCommentHidden(id, true);
  }

  @Patch('comments/:id/unhide')
  unhideComment(@Param('id', ParseIntPipe) id: number) {
    return this.service.setCommentHidden(id, false);
  }

  @Get('messages')
  listMessages(@Query('onlyHidden') onlyHidden?: string) {
    return this.service.listMessages(onlyHidden === undefined ? undefined : onlyHidden === 'true');
  }

  @Patch('messages/:id/hide')
  hideMessage(@Param('id', ParseIntPipe) id: number) {
    return this.service.setMessageDeleted(id, true);
  }

  @Patch('messages/:id/unhide')
  unhideMessage(@Param('id', ParseIntPipe) id: number) {
    return this.service.setMessageDeleted(id, false);
  }
}
