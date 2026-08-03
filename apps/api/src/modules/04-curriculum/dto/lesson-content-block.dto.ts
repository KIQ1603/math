import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class CreateLessonContentBlockDto {
  @IsIn(['video', 'theory', 'pdf'])
  type: 'video' | 'theory' | 'pdf';

  @IsOptional()
  @IsString()
  title?: string;

  @IsString()
  @MinLength(1)
  content: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;

  // null/omitted defers to the parent lesson's premium chain.
  @IsOptional()
  @IsBoolean()
  isPremium?: boolean | null;
}

export class UpdateLessonContentBlockDto {
  @IsOptional()
  @IsIn(['video', 'theory', 'pdf'])
  type?: 'video' | 'theory' | 'pdf';

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  content?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;

  @IsOptional()
  @IsBoolean()
  isPremium?: boolean | null;
}
