import { Injectable } from '@nestjs/common';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import { UpsertSettingDto } from './dto/admin.dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.systemSetting.findMany({ where: { tenantId: DEFAULT_TENANT_ID } });
  }

  upsert(key: string, dto: UpsertSettingDto) {
    return this.prisma.systemSetting.upsert({
      where: { tenantId_key: { tenantId: DEFAULT_TENANT_ID, key } },
      update: { value: dto.value },
      create: { tenantId: DEFAULT_TENANT_ID, key, value: dto.value },
    });
  }
}
