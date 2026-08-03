import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCommentDto, RateLessonDto } from './dto/lesson-social.dto';

@Injectable()
export class LessonSocialService {
  constructor(private readonly prisma: PrismaService) {}

  async rate(lessonId: number, studentId: number, dto: RateLessonDto) {
    await this.assertLessonExists(lessonId);
    return this.prisma.lessonRating.upsert({
      where: { lessonId_studentId: { lessonId, studentId } },
      create: { tenantId: DEFAULT_TENANT_ID, lessonId, studentId, stars: dto.stars },
      update: { stars: dto.stars },
    });
  }

  async getRatingSummary(lessonId: number) {
    await this.assertLessonExists(lessonId);
    const agg = await this.prisma.lessonRating.aggregate({
      where: { lessonId },
      _avg: { stars: true },
      _count: { stars: true },
    });
    return { average: agg._avg.stars ?? 0, count: agg._count.stars };
  }

  async addComment(lessonId: number, userId: number, dto: CreateCommentDto) {
    await this.assertLessonExists(lessonId);
    if (dto.parentCommentId) {
      const parent = await this.prisma.lessonComment.findFirst({
        where: { id: dto.parentCommentId, lessonId },
      });
      if (!parent) throw new NotFoundException('Không tìm thấy bình luận gốc');
    }
    return this.prisma.lessonComment.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        lessonId,
        userId,
        parentCommentId: dto.parentCommentId,
        content: dto.content,
      },
    });
  }

  async listComments(lessonId: number, userId: number, roleCode: string) {
    const lesson = await this.assertLessonExists(lessonId);
    const canModerate = roleCode === 'admin' || lesson.createdBy === userId;
    return this.prisma.lessonComment.findMany({
      where: { lessonId, ...(canModerate ? {} : { isHidden: false }) },
      include: { user: { select: { id: true, fullName: true, avatarUrl: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async hideComment(commentId: number, userId: number, roleCode: string) {
    const comment = await this.prisma.lessonComment.findUnique({ where: { id: commentId } });
    if (!comment) throw new NotFoundException('Không tìm thấy bình luận');
    const lesson = await this.assertLessonExists(comment.lessonId);
    if (roleCode !== 'admin' && lesson.createdBy !== userId) {
      throw new ForbiddenException('Chỉ người tạo bài học hoặc admin được ẩn bình luận');
    }
    return this.prisma.lessonComment.update({ where: { id: commentId }, data: { isHidden: true } });
  }

  async deleteComment(commentId: number, userId: number, roleCode: string) {
    const comment = await this.prisma.lessonComment.findUnique({ where: { id: commentId } });
    if (!comment) throw new NotFoundException('Không tìm thấy bình luận');
    if (roleCode !== 'admin' && comment.userId !== userId) {
      throw new ForbiddenException('Bạn không phải người viết bình luận này');
    }
    await this.prisma.lessonComment.delete({ where: { id: commentId } });
  }

  private async assertLessonExists(lessonId: number) {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, tenantId: DEFAULT_TENANT_ID },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy bài học');
    return lesson;
  }
}
