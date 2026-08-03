import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

const PROFILE_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  avatarUrl: true,
  isActive: true,
  lastActiveAt: true,
  createdAt: true,
  role: { select: { code: true, name: true } },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  getProfile(userId: number) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: PROFILE_SELECT,
    });
  }

  updateProfile(userId: number, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: dto,
      select: PROFILE_SELECT,
    });
  }

  async heartbeat(userId: number): Promise<{ lastActiveAt: Date }> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { lastActiveAt: new Date() },
      select: { lastActiveAt: true },
    });
    return { lastActiveAt: user.lastActiveAt! };
  }
}
