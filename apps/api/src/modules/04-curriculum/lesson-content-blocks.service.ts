import { Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { MembershipAccessService } from '../09-memberships/membership-access.service';
import {
  CreateLessonContentBlockDto,
  UpdateLessonContentBlockDto,
} from './dto/lesson-content-block.dto';
import { resolvePremium } from './lesson-premium.util';
import { LessonsService } from './lessons.service';

@Injectable()
export class LessonContentBlocksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lessonsService: LessonsService,
    private readonly membershipAccess: MembershipAccessService,
  ) {}

  /** Ordered list of a lesson's content blocks. Only students are ever gated —
   * admin/teacher previewing (or the lesson's own creator) always sees the
   * real content. A locked block keeps its id/type/title (so the student-facing
   * menu can still show it, just marked locked) but its `content` is nulled out
   * so the real URL/text never reaches a client without access. */
  async listByLesson(lessonId: number, userId: number, roleCode: string) {
    const lesson = await this.lessonsService.findLessonOrThrow(lessonId);
    this.lessonsService.assertCanView(lesson, userId, roleCode);
    const blocks = await this.prisma.lessonContentBlock.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, lessonId },
      orderBy: { orderIndex: 'asc' },
    });

    if (roleCode !== 'student' || blocks.length === 0) {
      return blocks.map((b) => ({ ...b, locked: false }));
    }

    const { ancestor, grandAncestor } = await this.lessonsService.getPremiumAncestors(lesson);
    const hasPremium = await this.membershipAccess.hasActivePremium(userId);

    return blocks.map((b) => {
      const locked =
        !hasPremium &&
        resolvePremium([b.isPremium, lesson.isPremiumDefault, ancestor?.isPremiumDefault, grandAncestor?.isPremiumDefault]);
      return { ...b, content: locked ? null : b.content, locked };
    });
  }

  async findOne(id: number) {
    const block = await this.prisma.lessonContentBlock.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!block) throw new NotFoundException('Không tìm thấy nội dung');
    return block;
  }

  /** Single-block gated read — backs the dedicated part-view page so a locked
   * block's real content is never sent, matching listByLesson's guarantee. */
  async findOneGated(id: number, userId: number, roleCode: string) {
    const block = await this.findOne(id);
    const lesson = await this.lessonsService.findLessonOrThrow(block.lessonId);
    this.lessonsService.assertCanView(lesson, userId, roleCode);
    if (roleCode !== 'student') return { ...block, locked: false };

    const { ancestor, grandAncestor } = await this.lessonsService.getPremiumAncestors(lesson);
    const hasPremium = await this.membershipAccess.hasActivePremium(userId);
    const locked =
      !hasPremium &&
      resolvePremium([block.isPremium, lesson.isPremiumDefault, ancestor?.isPremiumDefault, grandAncestor?.isPremiumDefault]);
    return { ...block, content: locked ? null : block.content, locked };
  }

  async create(lessonId: number, userId: number, roleCode: string, dto: CreateLessonContentBlockDto) {
    const lesson = await this.lessonsService.findLessonOrThrow(lessonId);
    this.lessonsService.assertOwnerOrAdmin(lesson, userId, roleCode);
    const block = await this.prisma.lessonContentBlock.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        lessonId,
        type: dto.type,
        title: dto.title,
        content: dto.content,
        orderIndex: dto.orderIndex ?? 0,
        isPremium: dto.isPremium,
      },
    });
    // A brand-new block is always a brand-new required part — see
    // reopenCompletionForNewPart's own doc comment.
    await this.lessonsService.reopenCompletionForNewPart(lessonId);
    return block;
  }

  async update(id: number, userId: number, roleCode: string, dto: UpdateLessonContentBlockDto) {
    const block = await this.findOne(id);
    const lesson = await this.lessonsService.findLessonOrThrow(block.lessonId);
    this.lessonsService.assertOwnerOrAdmin(lesson, userId, roleCode);
    return this.prisma.lessonContentBlock.update({ where: { id }, data: dto });
  }

  async remove(id: number, userId: number, roleCode: string) {
    const block = await this.findOne(id);
    const lesson = await this.lessonsService.findLessonOrThrow(block.lessonId);
    this.lessonsService.assertOwnerOrAdmin(lesson, userId, roleCode);
    await this.prisma.lessonContentBlock.delete({ where: { id } });
  }
}
