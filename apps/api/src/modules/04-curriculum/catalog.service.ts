import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CacheService } from '../../common/cache/cache.service';
import { DEFAULT_TENANT_ID } from '../../common/constants/tenant.constant';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateChapterDto,
  CreateGradeDto,
  CreateTextbookSetDto,
  CreateTopicDto,
  CreateTopicGroupDto,
  UpdateChapterDto,
  UpdateGradeDto,
  UpdateTextbookSetDto,
  UpdateTopicDto,
  UpdateTopicGroupDto,
} from './dto/catalog.dto';

/**
 * CRUD for the curriculum lookup hierarchy: grades/textbook_sets (admin-only,
 * docs/define.md 4.1.5) and chapters/topic_groups/topics (teacher+admin, 4.1.6).
 * All five are simple named lookups, kept in one service to avoid five
 * near-identical files.
 */
const CACHE_PREFIX = 'catalog:';

/** Strip diacritics so "lop 1" matches "Lớp 1". */
const fold = (s: string | null | undefined) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  // ---- grades ----
  listGrades() {
    return this.cache.getOrSet(`${CACHE_PREFIX}grades`, () =>
      this.prisma.grade.findMany({ where: { tenantId: DEFAULT_TENANT_ID }, orderBy: { id: 'asc' } }),
    );
  }
  async createGrade(dto: CreateGradeDto) {
    const grade = await this.prisma.grade.create({ data: { ...dto, tenantId: DEFAULT_TENANT_ID } });
    await this.cache.invalidate(`${CACHE_PREFIX}grades`);
    return grade;
  }
  async updateGrade(id: number, dto: UpdateGradeDto) {
    await this.findOrThrow(this.prisma.grade, id, 'Không tìm thấy khối lớp');
    const grade = await this.prisma.grade.update({ where: { id }, data: dto });
    await this.cache.invalidate(`${CACHE_PREFIX}grades`);
    return grade;
  }
  async deleteGrade(id: number) {
    await this.findOrThrow(this.prisma.grade, id, 'Không tìm thấy khối lớp');
    await this.prisma.grade.delete({ where: { id } });
    await this.cache.invalidate(`${CACHE_PREFIX}grades`);
  }

  /** One-shot search across the whole Lộ trình structure (grades, textbook
   * sets, chapters, topic groups, topics). Built from the already-cached list
   * queries, so it adds no database work; matching is diacritic-insensitive.
   * Students never see draft textbook sets or the chapters under them. */
  async searchCurriculum(query: string, includeDrafts = false, perType = 6) {
    const needle = fold(query.trim());
    if (needle === '') return [];
    const [grades, sets, chapters, groups, topics] = await Promise.all([
      this.listGrades(),
      this.listTextbookSets(undefined, includeDrafts),
      this.listChapters(),
      this.listTopicGroups(),
      this.listTopics(),
    ]);
    const gradeName = new Map(grades.map((g) => [g.id, g.name ?? '']));
    const setById = new Map(sets.map((s) => [s.id, s]));
    const groupName = new Map(groups.map((g) => [g.id, g.name ?? '']));
    const match = (...parts: (string | null | undefined)[]) => fold(parts.join(' ')).includes(needle);
    type Hit = {
      type: 'grade' | 'textbook-set' | 'chapter' | 'topic-group' | 'topic';
      id: number;
      name: string;
      gradeId: number | null;
      context: string | null;
    };
    const hits: Hit[] = [];
    const take = (arr: Hit[]) => hits.push(...arr.slice(0, perType));
    take(
      grades
        .filter((g) => match(g.name))
        .map((g) => ({ type: 'grade', id: g.id, name: g.name ?? '', gradeId: g.id, context: null })),
    );
    take(
      sets
        .filter((s) => match(s.name, gradeName.get(s.gradeId)))
        .map((s) => ({
          type: 'textbook-set',
          id: s.id,
          name: s.name ?? 'Bộ sách',
          gradeId: s.gradeId,
          context: gradeName.get(s.gradeId) || null,
        })),
    );
    take(
      chapters
        .filter((c) => setById.has(c.textbookSetId) && match(c.name))
        .map((c) => {
          const set = setById.get(c.textbookSetId)!;
          return {
            type: 'chapter',
            id: c.id,
            name: c.name ?? 'Chương',
            gradeId: set.gradeId,
            context: [gradeName.get(set.gradeId), set.name].filter(Boolean).join(' · ') || null,
          };
        }),
    );
    take(
      groups
        .filter((g) => match(g.name))
        .map((g) => ({ type: 'topic-group', id: g.id, name: g.name ?? 'Chuyên đề', gradeId: null, context: null })),
    );
    take(
      topics
        .filter((t) => match(t.name))
        .map((t) => ({
          type: 'topic',
          id: t.id,
          name: t.name ?? 'Chủ đề',
          gradeId: null,
          context: groupName.get(t.topicGroupId) || null,
        })),
    );
    return hits;
  }

  // ---- textbook sets ----
  // Students never see "draft" sets — same visibility rule as
  // Lesson.status. Teachers/admin (content authors) still see everything.
  listTextbookSets(gradeId?: number, includeDrafts = false) {
    return this.cache.getOrSet(
      `${CACHE_PREFIX}textbook-sets:${gradeId ?? 'all'}:${includeDrafts ? 'all' : 'published'}`,
      () =>
        this.prisma.textbookSet.findMany({
          where: {
            tenantId: DEFAULT_TENANT_ID,
            ...(gradeId ? { gradeId } : {}),
            ...(includeDrafts ? {} : { status: 'published' }),
          },
          orderBy: { id: 'asc' },
        }),
    );
  }
  async createTextbookSet(dto: CreateTextbookSetDto) {
    const row = await this.prisma.textbookSet.create({ data: { ...dto, tenantId: DEFAULT_TENANT_ID } });
    await this.cache.invalidatePrefix(`${CACHE_PREFIX}textbook-sets:`);
    return row;
  }
  async updateTextbookSet(id: number, dto: UpdateTextbookSetDto) {
    await this.findOrThrow(this.prisma.textbookSet, id, 'Không tìm thấy bộ sách');
    const row = await this.prisma.textbookSet.update({ where: { id }, data: dto });
    await this.cache.invalidatePrefix(`${CACHE_PREFIX}textbook-sets:`);
    return row;
  }
  async deleteTextbookSet(id: number) {
    await this.findOrThrow(this.prisma.textbookSet, id, 'Không tìm thấy bộ sách');
    const chapterCount = await this.prisma.chapter.count({ where: { textbookSetId: id } });
    if (chapterCount > 0) {
      throw new ConflictException('Không thể xóa bộ sách đang có chương bên trong — xóa hết chương trước.');
    }
    await this.prisma.textbookSet.delete({ where: { id } });
    await this.cache.invalidatePrefix(`${CACHE_PREFIX}textbook-sets:`);
  }

  // ---- chapters ----
  listChapters(textbookSetId?: number) {
    return this.prisma.chapter.findMany({
      where: { tenantId: DEFAULT_TENANT_ID, ...(textbookSetId ? { textbookSetId } : {}) },
      orderBy: { orderIndex: 'asc' },
    });
  }
  async createChapter(dto: CreateChapterDto) {
    // New chapters default to last in their textbook set — never sent by the
    // admin UI, and the column has no DB default, so without this a fresh
    // chapter would land at orderIndex=null (sorts first, not last).
    let orderIndex = dto.orderIndex;
    if (orderIndex == null) {
      const max = await this.prisma.chapter.aggregate({
        where: { textbookSetId: dto.textbookSetId },
        _max: { orderIndex: true },
      });
      orderIndex = (max._max.orderIndex ?? -1) + 1;
    }
    return this.prisma.chapter.create({ data: { ...dto, orderIndex, tenantId: DEFAULT_TENANT_ID } });
  }
  async updateChapter(id: number, dto: UpdateChapterDto) {
    await this.findOrThrow(this.prisma.chapter, id, 'Không tìm thấy chương');
    return this.prisma.chapter.update({ where: { id }, data: dto });
  }
  async deleteChapter(id: number) {
    await this.findOrThrow(this.prisma.chapter, id, 'Không tìm thấy chương');
    await this.prisma.chapter.delete({ where: { id } });
  }

  // ---- topic groups ----
  listTopicGroups() {
    return this.cache.getOrSet(`${CACHE_PREFIX}topic-groups`, () =>
      this.prisma.topicGroup.findMany({ where: { tenantId: DEFAULT_TENANT_ID }, orderBy: { id: 'asc' } }),
    );
  }
  async createTopicGroup(dto: CreateTopicGroupDto) {
    const row = await this.prisma.topicGroup.create({ data: { ...dto, tenantId: DEFAULT_TENANT_ID } });
    await this.cache.invalidate(`${CACHE_PREFIX}topic-groups`);
    return row;
  }
  async updateTopicGroup(id: number, dto: UpdateTopicGroupDto) {
    await this.findOrThrow(this.prisma.topicGroup, id, 'Không tìm thấy nhóm chuyên đề');
    const row = await this.prisma.topicGroup.update({ where: { id }, data: dto });
    await this.cache.invalidate(`${CACHE_PREFIX}topic-groups`);
    return row;
  }
  async deleteTopicGroup(id: number) {
    await this.findOrThrow(this.prisma.topicGroup, id, 'Không tìm thấy nhóm chuyên đề');
    await this.prisma.topicGroup.delete({ where: { id } });
    await this.cache.invalidate(`${CACHE_PREFIX}topic-groups`);
  }

  // ---- topics ----
  listTopics(topicGroupId?: number) {
    return this.cache.getOrSet(`${CACHE_PREFIX}topics:${topicGroupId ?? 'all'}`, () =>
      this.prisma.topic.findMany({
        where: { tenantId: DEFAULT_TENANT_ID, ...(topicGroupId ? { topicGroupId } : {}) },
        orderBy: { orderIndex: 'asc' },
      }),
    );
  }
  async createTopic(dto: CreateTopicDto) {
    // Same "defaults to last" rule as createChapter.
    let orderIndex = dto.orderIndex;
    if (orderIndex == null) {
      const max = await this.prisma.topic.aggregate({
        where: { topicGroupId: dto.topicGroupId },
        _max: { orderIndex: true },
      });
      orderIndex = (max._max.orderIndex ?? -1) + 1;
    }
    const row = await this.prisma.topic.create({
      data: { ...dto, orderIndex, tenantId: DEFAULT_TENANT_ID },
    });
    await this.cache.invalidatePrefix(`${CACHE_PREFIX}topics:`);
    return row;
  }
  async updateTopic(id: number, dto: UpdateTopicDto) {
    await this.findOrThrow(this.prisma.topic, id, 'Không tìm thấy chủ đề');
    const row = await this.prisma.topic.update({ where: { id }, data: dto });
    await this.cache.invalidatePrefix(`${CACHE_PREFIX}topics:`);
    return row;
  }
  async deleteTopic(id: number) {
    await this.findOrThrow(this.prisma.topic, id, 'Không tìm thấy chủ đề');
    await this.prisma.topic.delete({ where: { id } });
    await this.cache.invalidatePrefix(`${CACHE_PREFIX}topics:`);
  }

  // ---- program types: read-only lookup consumed by the Classes/Exams create forms ----
  listProgramTypes() {
    return this.cache.getOrSet(`${CACHE_PREFIX}program-types`, () =>
      this.prisma.programType.findMany({ where: { tenantId: DEFAULT_TENANT_ID }, orderBy: { id: 'asc' } }),
    );
  }

  // ---- question types / difficulty levels: read-only lookups for the Questions module ----
  listQuestionTypes() {
    return this.cache.getOrSet(`${CACHE_PREFIX}question-types`, () =>
      this.prisma.questionType.findMany({ orderBy: { id: 'asc' } }),
    );
  }
  listDifficultyLevels() {
    return this.cache.getOrSet(`${CACHE_PREFIX}difficulty-levels`, () =>
      this.prisma.difficultyLevel.findMany({
        where: { tenantId: DEFAULT_TENANT_ID },
        orderBy: { orderIndex: 'asc' },
      }),
    );
  }

  private async findOrThrow(
    delegate: { findUnique: (args: { where: { id: number } }) => Promise<unknown> },
    id: number,
    message: string,
  ) {
    const row = await delegate.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(message);
    return row;
  }
}
