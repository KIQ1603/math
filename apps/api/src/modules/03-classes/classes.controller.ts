import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Delete,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ClassesService } from './classes.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { CreateClassDto } from './dto/create-class.dto';
import { JoinClassDto } from './dto/join-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { UpdateMemberStatusDto } from './dto/update-member-status.dto';

@Controller('classes')
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}

  @Post()
  @Roles('teacher')
  create(@CurrentUser('userId') teacherId: number, @Body() dto: CreateClassDto) {
    return this.classesService.createClass(teacherId, dto);
  }

  @Post('join')
  @Roles('student')
  join(@CurrentUser('userId') studentId: number, @Body() dto: JoinClassDto) {
    return this.classesService.joinClass(studentId, dto.classCode);
  }

  @Get('mine')
  findMine(@CurrentUser('userId') userId: number, @CurrentUser('roleCode') roleCode: string) {
    return this.classesService.findMine(userId, roleCode);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.classesService.findOne(id, userId, roleCode);
  }

  @Patch(':id')
  @Roles('teacher', 'admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateClassDto,
  ) {
    return this.classesService.updateClass(id, userId, roleCode, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.classesService.softDelete(id);
  }

  @Get(':id/members')
  @Roles('teacher', 'admin')
  listMembers(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Query('status') status?: string,
  ) {
    return this.classesService.listMembers(id, userId, roleCode, status);
  }

  @Patch(':id/members/:memberId')
  @Roles('teacher')
  updateMemberStatus(
    @Param('id', ParseIntPipe) id: number,
    @Param('memberId', ParseIntPipe) memberId: number,
    @CurrentUser('userId') teacherId: number,
    @Body() dto: UpdateMemberStatusDto,
  ) {
    return this.classesService.updateMemberStatus(id, memberId, teacherId, dto);
  }

  @Post(':id/announcements')
  @Roles('teacher', 'admin')
  createAnnouncement(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: CreateAnnouncementDto,
  ) {
    return this.classesService.createAnnouncement(id, userId, roleCode, dto);
  }

  @Get(':id/announcements')
  listAnnouncements(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.classesService.listAnnouncements(id, userId, roleCode);
  }
}
