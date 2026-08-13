import { IsBoolean, IsIn, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateGradeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;
}
export class UpdateGradeDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;
}

export class CreateTextbookSetDto {
  @IsInt()
  gradeId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name: string;

  // Same draft/published semantics as Lesson.status. Optional — service
  // defaults to 'draft' when omitted.
  @IsOptional()
  @IsIn(['draft', 'published'])
  status?: 'draft' | 'published';

  // Tri-state premium fallback for every lesson under this chương trình —
  // null/omitted means "no default set here, defer to the global default (premium)".
  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}
export class UpdateTextbookSetDto {
  @IsOptional()
  @IsInt()
  gradeId?: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsIn(['draft', 'published'])
  status?: 'draft' | 'published';

  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}

export class CreateChapterDto {
  @IsInt()
  textbookSetId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsInt()
  orderIndex?: number;

  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}
export class UpdateChapterDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsInt()
  orderIndex?: number;

  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}

export class CreateTopicGroupDto {
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}
export class UpdateTopicGroupDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}

export class CreateTopicDto {
  @IsInt()
  topicGroupId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsInt()
  orderIndex?: number;

  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}
export class UpdateTopicDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsInt()
  orderIndex?: number;

  @IsOptional()
  @IsBoolean()
  isPremiumDefault?: boolean | null;
}
