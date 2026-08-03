import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ClassChatService } from './class-chat.service';

@Controller('class-messages')
export class ClassChatController {
  constructor(private readonly classChatService: ClassChatService) {}

  @Get()
  listHistory(
    @Query('classId', ParseIntPipe) classId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.classChatService.listHistory(classId, userId, roleCode);
  }

  @Patch(':id/pin')
  @Roles('teacher', 'admin')
  pin(
    @Param('id', ParseIntPipe) id: number,
    @Query('classId', ParseIntPipe) classId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.classChatService.pinMessage(classId, id, userId, roleCode);
  }

  @Patch(':id/delete')
  @HttpCode(HttpStatus.OK)
  delete(
    @Param('id', ParseIntPipe) id: number,
    @Query('classId', ParseIntPipe) classId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.classChatService.deleteMessage(classId, id, userId, roleCode);
  }
}
