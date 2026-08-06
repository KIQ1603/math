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
import { NotificationsService } from '../10-notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { AdminLookupsService } from './admin-lookups.service';
import { AdminUsersService } from './admin-users.service';
import {
  BroadcastNotificationDto,
  CreateDifficultyLevelDto,
  CreateExamCategoryDto,
  CreatePaymentMethodDto,
  CreateUserByAdminDto,
  UpdateDifficultyLevelDto,
  UpdateExamCategoryDto,
  UpdatePaymentMethodDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
  UpsertSettingDto,
} from './dto/admin.dto';
import { SettingsService } from './settings.service';

@Controller('admin')
@Roles('admin')
export class AdminController {
  constructor(
    private readonly adminUsersService: AdminUsersService,
    private readonly settingsService: SettingsService,
    private readonly adminLookupsService: AdminLookupsService,
    private readonly notificationsService: NotificationsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('users')
  createUser(@Body() dto: CreateUserByAdminDto) {
    return this.adminUsersService.createUser(dto);
  }

  @Get('users')
  listUsers(
    @Query('roleCode') roleCode?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminUsersService.listUsers(
      roleCode,
      search,
      page ? Number(page) : undefined,
      limit ? Number(limit) : undefined,
    );
  }

  @Patch('users/:id/status')
  updateUserStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserStatusDto) {
    return this.adminUsersService.updateStatus(id, dto);
  }

  @Patch('users/:id/role')
  updateUserRole(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserRoleDto) {
    return this.adminUsersService.updateRole(id, dto);
  }

  @Delete('users/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteUser(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') adminId: number) {
    await this.adminUsersService.deleteUser(id, adminId);
  }

  @Get('settings')
  listSettings() {
    return this.settingsService.list();
  }

  @Patch('settings/:key')
  upsertSetting(@Param('key') key: string, @Body() dto: UpsertSettingDto) {
    return this.settingsService.upsert(key, dto);
  }

  // Read access needs to reach teachers too — they pick a category when creating
  // an exam. This overrides the controller-level @Roles('admin') for this route only.
  @Get('exam-categories')
  @Roles('teacher', 'admin')
  listExamCategories() {
    return this.adminLookupsService.listExamCategories();
  }

  @Post('exam-categories')
  createExamCategory(@Body() dto: CreateExamCategoryDto) {
    return this.adminLookupsService.createExamCategory(dto);
  }

  @Patch('exam-categories/:id')
  updateExamCategory(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateExamCategoryDto) {
    return this.adminLookupsService.updateExamCategory(id, dto);
  }

  @Delete('exam-categories/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteExamCategory(@Param('id', ParseIntPipe) id: number) {
    await this.adminLookupsService.deleteExamCategory(id);
  }

  // GET /difficulty-levels (public read) already lives in CatalogController —
  // write ops are admin-only, so those live here instead of duplicating that route.
  @Post('difficulty-levels')
  createDifficultyLevel(@Body() dto: CreateDifficultyLevelDto) {
    return this.adminLookupsService.createDifficultyLevel(dto);
  }

  @Patch('difficulty-levels/:id')
  updateDifficultyLevel(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDifficultyLevelDto) {
    return this.adminLookupsService.updateDifficultyLevel(id, dto);
  }

  @Delete('difficulty-levels/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteDifficultyLevel(@Param('id', ParseIntPipe) id: number) {
    await this.adminLookupsService.deleteDifficultyLevel(id);
  }

  @Get('payment-methods')
  listPaymentMethods() {
    return this.adminLookupsService.listPaymentMethods();
  }

  @Post('payment-methods')
  createPaymentMethod(@Body() dto: CreatePaymentMethodDto) {
    return this.adminLookupsService.createPaymentMethod(dto);
  }

  @Patch('payment-methods/:id')
  updatePaymentMethod(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePaymentMethodDto) {
    return this.adminLookupsService.updatePaymentMethod(id, dto);
  }

  /** docs/define.md 9.1.5 — system-wide notification, distinct from per-class announcements. */
  @Post('notifications/broadcast')
  async broadcast(@CurrentUser('userId') adminId: number, @Body() dto: BroadcastNotificationDto) {
    const users = await this.prisma.user.findMany({
      where: {
        tenantId: DEFAULT_TENANT_ID,
        ...(dto.roleFilter ? { role: { code: dto.roleFilter } } : {}),
      },
      select: { id: true },
    });
    const targetLabel =
      dto.roleFilter === 'student'
        ? 'Chỉ học sinh'
        : dto.roleFilter === 'teacher'
          ? 'Chỉ giáo viên'
          : 'Tất cả người dùng';
    await this.notificationsService.broadcast(adminId, dto.title, dto.body, targetLabel, users.map((u) => u.id));
    return { sentTo: users.length };
  }

  @Get('notifications/broadcasts')
  listBroadcasts() {
    return this.notificationsService.listBroadcasts();
  }
}
