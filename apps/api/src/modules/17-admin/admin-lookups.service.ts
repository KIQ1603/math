import { Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateDifficultyLevelDto,
  CreateExamCategoryDto,
  CreatePaymentMethodDto,
  UpdateDifficultyLevelDto,
  UpdateExamCategoryDto,
  UpdatePaymentMethodDto,
} from './dto/admin.dto';

@Injectable()
export class AdminLookupsService {
  constructor(private readonly prisma: PrismaService) {}

  listExamCategories() {
    return this.prisma.examCategory.findMany({
      where: { tenantId: DEFAULT_TENANT_ID },
      orderBy: { orderIndex: 'asc' },
    });
  }

  createExamCategory(dto: CreateExamCategoryDto) {
    return this.prisma.examCategory.create({ data: { ...dto, tenantId: DEFAULT_TENANT_ID } });
  }

  async updateExamCategory(id: number, dto: UpdateExamCategoryDto) {
    const category = await this.prisma.examCategory.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!category) throw new NotFoundException('Không tìm thấy loại đề thi');
    return this.prisma.examCategory.update({ where: { id }, data: dto });
  }

  async deleteExamCategory(id: number) {
    const category = await this.prisma.examCategory.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!category) throw new NotFoundException('Không tìm thấy loại đề thi');
    await this.prisma.examCategory.delete({ where: { id } });
  }

  createDifficultyLevel(dto: CreateDifficultyLevelDto) {
    return this.prisma.difficultyLevel.create({ data: { ...dto, tenantId: DEFAULT_TENANT_ID } });
  }

  async updateDifficultyLevel(id: number, dto: UpdateDifficultyLevelDto) {
    const level = await this.prisma.difficultyLevel.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!level) throw new NotFoundException('Không tìm thấy mức độ');
    return this.prisma.difficultyLevel.update({ where: { id }, data: dto });
  }

  async deleteDifficultyLevel(id: number) {
    const level = await this.prisma.difficultyLevel.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!level) throw new NotFoundException('Không tìm thấy mức độ');
    await this.prisma.difficultyLevel.delete({ where: { id } });
  }

  listPaymentMethods() {
    return this.prisma.paymentMethod.findMany({ where: { tenantId: DEFAULT_TENANT_ID } });
  }

  createPaymentMethod(dto: CreatePaymentMethodDto) {
    return this.prisma.paymentMethod.create({
      data: { ...dto, tenantId: DEFAULT_TENANT_ID, isActive: dto.isActive ?? true },
    });
  }

  async updatePaymentMethod(id: number, dto: UpdatePaymentMethodDto) {
    const method = await this.prisma.paymentMethod.findFirst({
      where: { id, tenantId: DEFAULT_TENANT_ID },
    });
    if (!method) throw new NotFoundException('Không tìm thấy phương thức thanh toán');
    return this.prisma.paymentMethod.update({ where: { id }, data: dto });
  }
}
