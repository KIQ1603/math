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
import { AssignmentsService } from './assignments.service';
import {
  AttachAssignmentQuestionDto,
  CreateAssignmentDto,
  SubmitAssignmentDto,
  UpdateAssignmentDto,
  UpdateAssignmentStatusDto,
} from './dto/assignment.dto';
import { SubmissionsService } from './submissions.service';

@Controller('assignments')
export class AssignmentsController {
  constructor(
    private readonly assignmentsService: AssignmentsService,
    private readonly submissionsService: SubmissionsService,
  ) {}

  @Post()
  @Roles('teacher', 'admin')
  create(
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: CreateAssignmentDto,
  ) {
    return this.assignmentsService.create(userId, roleCode, dto);
  }

  @Get()
  listForClass(
    @Query('classId', ParseIntPipe) classId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.assignmentsService.listForClass(classId, userId, roleCode);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.assignmentsService.findOne(id, userId, roleCode);
  }

  @Patch(':id')
  @Roles('teacher', 'admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateAssignmentDto,
  ) {
    return this.assignmentsService.update(id, userId, roleCode, dto);
  }

  @Patch(':id/status')
  @Roles('teacher', 'admin')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: UpdateAssignmentStatusDto,
  ) {
    return this.assignmentsService.updateStatus(id, userId, roleCode, dto);
  }

  @Get(':id/questions')
  listQuestions(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    return this.assignmentsService.listQuestionsSafe(id, userId, roleCode);
  }

  @Post(':id/questions')
  @Roles('teacher', 'admin')
  attachQuestion(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Body() dto: AttachAssignmentQuestionDto,
  ) {
    return this.assignmentsService.attachQuestion(id, userId, roleCode, dto);
  }

  @Delete(':id/questions/:linkId')
  @Roles('teacher', 'admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async detachQuestion(
    @Param('id', ParseIntPipe) id: number,
    @Param('linkId', ParseIntPipe) linkId: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
  ) {
    await this.assignmentsService.detachQuestion(id, linkId, userId, roleCode);
  }

  @Post(':id/submissions')
  @Roles('student')
  submit(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') studentId: number,
    @Body() dto: SubmitAssignmentDto,
  ) {
    return this.submissionsService.submit(studentId, id, dto);
  }

  @Get(':id/submissions/mine')
  @Roles('student')
  listMySubmissions(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') studentId: number,
  ) {
    return this.submissionsService.listMine(id, studentId);
  }

  @Get(':id/submissions')
  @Roles('teacher', 'admin')
  listSubmissions(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('userId') userId: number,
    @CurrentUser('roleCode') roleCode: string,
    @Query('pending') pending?: string,
  ) {
    return this.submissionsService.listForAssignment(
      id,
      userId,
      roleCode,
      pending === undefined ? undefined : pending === 'true',
    );
  }
}
