import { IsBoolean, IsInt, IsNotEmptyObject, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class CreatePracticeSetDto {
  @IsInt()
  lessonId: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;

  // null/omitted means "inherit from the parent lesson's premium chain".
  @IsOptional()
  @IsBoolean()
  isPremium?: boolean | null;

  @IsOptional()
  @IsBoolean()
  isRandom?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  randomQuestionCount?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number | null;
}

export class UpdatePracticeSetDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;

  @IsOptional()
  @IsBoolean()
  isPremium?: boolean | null;

  @IsOptional()
  @IsBoolean()
  isRandom?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  randomQuestionCount?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number | null;
}

export class AttachQuestionDto {
  @IsInt()
  questionId: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;
}

export class SubmitAttemptDto {
  /** Keyed by questionId (string) -> answer shape depends on the question type. */
  @IsNotEmptyObject()
  answers: Record<string, unknown>;
}
