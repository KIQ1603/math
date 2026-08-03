import { IsBoolean, IsIn, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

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

  // Tri-state: true/false pins premium status, null/omitted inherits from
  // chapter/topic -> textbook_set/topic_group -> global default (premium).
  // Applies to any content block/practice set that doesn't set its own override.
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
