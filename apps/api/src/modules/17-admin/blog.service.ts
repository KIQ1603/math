import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateBlogPostDto, UpdateBlogPostDto } from './dto/blog.dto';

@Injectable()
export class BlogService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.blogPost.findMany({
      where: { tenantId: DEFAULT_TENANT_ID },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: number) {
    const post = await this.prisma.blogPost.findFirst({ where: { id, tenantId: DEFAULT_TENANT_ID } });
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');
    return post;
  }

  create(adminId: number, dto: CreateBlogPostDto) {
    const status = dto.status ?? 'draft';
    return this.prisma.blogPost.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        createdBy: adminId,
        title: dto.title,
        coverImageUrl: dto.coverImageUrl,
        content: dto.content,
        status,
        socialShareStatus: dto.socialShareStatus as Prisma.InputJsonValue | undefined,
        publishedAt: status === 'published' ? new Date() : null,
      },
    });
  }

  async update(id: number, dto: UpdateBlogPostDto) {
    const post = await this.findOne(id);
    return this.prisma.blogPost.update({
      where: { id },
      data: {
        ...dto,
        socialShareStatus: dto.socialShareStatus as Prisma.InputJsonValue | undefined,
        // First transition into 'published' stamps publishedAt; later saves
        // (even while staying published) never overwrite the original date.
        publishedAt: dto.status === 'published' && !post.publishedAt ? new Date() : undefined,
      },
    });
  }

  async delete(id: number) {
    await this.findOne(id);
    await this.prisma.blogPost.delete({ where: { id } });
  }
}
