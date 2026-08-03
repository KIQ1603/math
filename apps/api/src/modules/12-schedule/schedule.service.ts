import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateScheduleEventDto, UpdateScheduleEventDto } from './dto/schedule-event.dto';

@Injectable()
export class ScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  async create(classId: number, userId: number, roleCode: string, dto: CreateScheduleEventDto) {
    const klass = await this.assertOwnerOrAdmin(classId, userId, roleCode);
    return this.prisma.classScheduleEvent.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        classId: klass.id,
        createdBy: userId,
        title: dto.title,
        description: dto.description,
        eventType: dto.eventType,
        startAt: new Date(dto.startAt),
        endAt: dto.endAt ? new Date(dto.endAt) : undefined,
      },
    });
  }

  async listForClass(classId: number, userId: number, roleCode: string) {
    await this.assertCanView(classId, userId, roleCode);
    return this.prisma.classScheduleEvent.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, classId },
      orderBy: { startAt: 'asc' },
    });
  }

  async update(id: number, userId: number, roleCode: string, dto: UpdateScheduleEventDto) {
    const event = await this.findOrThrow(id);
    await this.assertOwnerOrAdmin(event.classId, userId, roleCode);
    return this.prisma.classScheduleEvent.update({
      where: { id },
      data: {
        ...dto,
        startAt: dto.startAt ? new Date(dto.startAt) : undefined,
        endAt: dto.endAt ? new Date(dto.endAt) : undefined,
      },
    });
  }

  async delete(id: number, userId: number, roleCode: string) {
    const event = await this.findOrThrow(id);
    await this.assertOwnerOrAdmin(event.classId, userId, roleCode);
    await this.prisma.classScheduleEvent.delete({ where: { id } });
  }

  private async findOrThrow(id: number) {
    const event = await this.prisma.classScheduleEvent.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!event) throw new NotFoundException('Không tìm thấy sự kiện lịch học');
    return event;
  }

  private async assertOwnerOrAdmin(classId: number, userId: number, roleCode: string) {
    const klass = await this.prisma.class.findFirst({
      where: { id: classId, tenantId: DEFAULT_TENANT_ID, deletedAt: null },
    });
    if (!klass) throw new NotFoundException('Không tìm thấy lớp học');
    if (roleCode !== 'admin' && klass.teacherId !== userId) {
      throw new ForbiddenException('Bạn không phải chủ nhiệm lớp này');
    }
    return klass;
  }

  private async assertCanView(classId: number, userId: number, roleCode: string) {
    if (roleCode === 'admin') return;
    const klass = await this.prisma.class.findFirst({
      where: { id: classId, tenantId: DEFAULT_TENANT_ID, deletedAt: null },
    });
    if (!klass) throw new NotFoundException('Không tìm thấy lớp học');
    if (klass.teacherId === userId) return;

    const membership = await this.prisma.classMember.findUnique({
      where: { classId_studentId: { classId, studentId: userId } },
    });
    if (!membership || membership.status !== 'approved') {
      throw new NotFoundException('Không tìm thấy lớp học');
    }
  }
}
