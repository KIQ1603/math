import { ArrayUnique, IsArray, IsBoolean, IsInt, IsNumber, IsObject, IsOptional, IsString, Min, MinLength } from 'class-validator';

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

  // When flipped true (from false/unset), PracticeSetsService seeds every
  // currently-attached question's `points` with an even split of 10 —
  // whatever's already there (from a previous custom-points session) is left
  // alone. When flipped false, points are left in place but simply ignored by
  // scoring (percent-of-correct takes back over).
  @IsOptional()
  @IsBoolean()
  useCustomPoints?: boolean;
}

export class AttachQuestionDto {
  @IsInt()
  questionId: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;
}

export class UpdateQuestionPointsDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  points: number;
}

export class SubmitAttemptDto {
  /** Keyed by questionId (string) -> answer shape depends on the question type.
   * Plain @IsObject, not @IsNotEmptyObject — submitting having answered
   * nothing at all (score 0) must still be allowed, not rejected. */
  @IsObject()
  answers: Record<string, unknown>;

  /** Every question the student was shown, answered or not. Required for
   * random-N-of-M sets, where the server otherwise cannot know the sample. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  questionIds?: number[];
}
