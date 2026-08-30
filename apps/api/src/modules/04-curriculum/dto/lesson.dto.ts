import { ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateLessonDto {
  @IsIn(['chapter', 'topic'])
  parentType: 'chapter' | 'topic';

  @IsInt()
  parentId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;

  // Tri-state, top-down cascade (NOT bottom-up inheritance — a chapter/topic
  // or textbook_set/topic_group above this that already set true/false wins
  // regardless of what's picked here): true/false forces premium status for
  // this lesson AND everything under it, null/omitted leaves the decision to
  // whatever's above. See resolvePremium() in lesson-premium.util.ts.
  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}

export class UpdateLessonDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;

  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}

export class UpdateLessonStatusDto {
  @IsIn(['draft', 'published'])
  status: 'draft' | 'published';
}

/** Publishes/un-publishes every lesson under one or more chapters/topics at
 * once — the "công bố cả chương/cả chương trình" bulk action, instead of
 * flipping each lesson's status one by one. `parentIds` can be a single
 * chapter/topic (bulk-publish that one chương) or every chapter/topic under
 * a textbook_set/topic_group (bulk-publish the whole chương trình). */
export class BulkUpdateLessonStatusDto {
  @IsIn(['chapter', 'topic'])
  parentType: 'chapter' | 'topic';

  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  parentIds: number[];

  @IsIn(['draft', 'published'])
  status: 'draft' | 'published';
}

export class CreateLessonExampleDto {
  @IsOptional()
  @IsString()
  content?: string;

  @IsString()
  @MinLength(1)
  solution: string;
}

export class UpdateLessonExampleDto {
  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  solution?: string;
}

export class UpdateLessonProgressDto {
  @IsInt()
  @Min(0)
  videoProgressPercent: number;
}
