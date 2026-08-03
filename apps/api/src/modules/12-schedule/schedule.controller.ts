import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateScheduleEventDto, UpdateScheduleEventDto } from './dto/schedule-event.dto';
import { ScheduleService } from './schedule.service';

@Controller('schedule-events')
export class ScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Post()
  @Roles('teacher', 'admin')
  create(
    @Query('classId', ParseIntPipe) classId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: CreateScheduleEventDto,
  ) {
    return this.scheduleService.create(classId, userId, roleCode, dto);
  }

  @Get()
  listForClass(
    @Query('classId', ParseIntPipe) classId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.scheduleService.listForClass(classId, userId, roleCode);
  }

  @Patch(':id')
  @Roles('teacher', 'admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateScheduleEventDto,
  ) {
    return this.scheduleService.update(id, userId, roleCode, dto);
  }

  @Delete(':id')
  @Roles('teacher', 'admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.scheduleService.delete(id, userId, roleCode);
  }
}
