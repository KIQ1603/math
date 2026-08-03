import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { paginate, toSkipTake } from '../../common/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserByAdminDto, UpdateUserRoleDto, UpdateUserStatusDto } from './dto/admin.dto';

const BCRYPT_ROUNDS = 12;

const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  isActive: true,
  lastActiveAt: true,
  createdAt: true,
  role: { select: { code: true, name: true } },
} as const;

@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** docs/define.md 9.3 — admin creates teacher/admin accounts with a temp password (no public signup for admin). */
  async createUser(dto: CreateUserByAdminDto) {
    const existing = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: DEFAULT_TENANT_ID, email: dto.email } },
    });
    if (existing) throw new ConflictException('Email đã được sử dụng');

    const role = await this.prisma.role.findUnique({ where: { code: dto.roleCode } });
    if (!role) throw new NotFoundException('Không tìm thấy vai trò');

    const tempPassword = crypto.randomBytes(9).toString('base64url');
    const passwordHash = await bcrypt.hash(tempPassword, BCRYPT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        email: dto.email,
        fullName: dto.fullName,
        passwordHash,
        roleId: role.id,
      },
      select: USER_SELECT,
    });

    // TODO(Phase 4 queue): email this instead of logging once the mailer is wired up.
    this.logger.warn(`Temp password for ${dto.email}: ${tempPassword}`);

    return { user, tempPassword };
  }

  async listUsers(roleCode?: string, search?: string, page?: number, limit?: number) {
    const where = {
      tenantId: DEFAULT_TENANT_ID,
      ...(roleCode ? { role: { code: roleCode } } : {}),
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' as const } },
              { fullName: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const { skip, take, page: p, limit: l } = toSkipTake(page, limit);
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({ where, select: USER_SELECT, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(data, total, p, l);
  }

  async updateStatus(id: number, dto: UpdateUserStatusDto) {
    await this.findOrThrow(id);
    return this.prisma.user.update({ where: { id }, data: { isActive: dto.isActive }, select: USER_SELECT });
  }

  async updateRole(id: number, dto: UpdateUserRoleDto) {
    await this.findOrThrow(id);
    const role = await this.prisma.role.findUnique({ where: { code: dto.roleCode } });
    if (!role) throw new NotFoundException('Không tìm thấy vai trò');
    return this.prisma.user.update({ where: { id }, data: { roleId: role.id }, select: USER_SELECT });
  }

  private async findOrThrow(id: number) {
    const user = await this.prisma.user.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');
    return user;
  }
}
