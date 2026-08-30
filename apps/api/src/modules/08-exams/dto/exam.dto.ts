import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmptyObject,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

export class CreateExamDto {
  @IsIn(['class', 'library'])
  scope: 'class' | 'library';

  // Either a preset category (admin-defined, shared across teachers) or a
  // custom name the teacher types themselves — never both, never neither;
  // enforced in ExamsService.create since it's a cross-field rule.
  @IsOptional()
  @IsInt()
  examCategoryId?: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  customCategoryName?: string;

  @IsOptional()
  @IsInt()
  classId?: number;

  @IsOptional()
  @IsInt()
  gradeId?: number;

  @IsOptional()
  @IsInt()
  chapterId?: number;

  @IsOptional()
  @IsInt()
  topicId?: number;

  @IsOptional()
  @IsInt()
  programTypeId?: number;

  @IsOptional()
  @IsString()
  sourceSchool?: string;

  @IsOptional()
  @IsString()
  schoolYear?: string;

  @IsString()
  @MinLength(1)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @IsPositive()
  durationMinutes?: number;

  @IsOptional()
  @IsISO8601()
  startTime?: string;

  @IsOptional()
  @IsISO8601()
  endTime?: string;

  @IsOptional()
  @IsBoolean()
  isRandom?: boolean;

  @IsOptional()
  @IsInt()
  @IsPositive()
  randomQuestionCount?: number;

  @IsOptional()
  @IsBoolean()
  shuffleQuestions?: boolean;

  @IsOptional()
  @IsBoolean()
  shuffleOptions?: boolean;

  @IsOptional()
  @IsBoolean()
  showResultImmediately?: boolean;

  // null = unlimited attempts; omitted on create defaults to 1 (schema default).
  @IsOptional()
  @IsInt()
  @Min(1)
  maxAttempts?: number | null;

  @IsOptional()
  @IsIn(['latest', 'highest'])
  scoreMode?: 'latest' | 'highest';

  @IsOptional()
  @IsBoolean()
  showSolution?: boolean;

  // Only meaningful for scope='library' (hệ thống) exams; ignored for
  // scope='class'. Omitted on create defaults to true (schema default).
  @IsOptional()
  @IsBoolean()
  isPremium?: boolean;
}

export class UpdateExamDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @IsPositive()
  durationMinutes?: number;

  @IsOptional()
  @IsISO8601()
  startTime?: string;

  @IsOptional()
  @IsISO8601()
  endTime?: string;

  @IsOptional()
  @IsBoolean()
  isRandom?: boolean;

  @IsOptional()
  @IsInt()
  @IsPositive()
  randomQuestionCount?: number;

  @IsOptional()
  @IsBoolean()
  shuffleQuestions?: boolean;

  @IsOptional()
  @IsBoolean()
  shuffleOptions?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxAttempts?: number | null;

  @IsOptional()
  @IsIn(['latest', 'highest'])
  scoreMode?: 'latest' | 'highest';

  @IsOptional()
  @IsBoolean()
  showSolution?: boolean;

  @IsOptional()
  @IsBoolean()
  isPremium?: boolean;
}

export class UpdateExamStatusDto {
  @IsIn(['draft', 'published', 'closed'])
  status: 'draft' | 'published' | 'closed';
}

export class UpdateShowResultDto {
  @IsBoolean()
  showResultImmediately: boolean;
}

export class AttachPoolQuestionDto {
  @IsInt()
  questionId: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;
}

export class SubmitExamDto {
  // Plain @IsObject, not @IsNotEmptyObject — a student who runs out of time
  // or gives up mid-exam must still be able to submit having answered
  // nothing at all (score 0), not get blocked by validation.
  @IsObject()
  answers: Record<string, unknown>;
}

export class GradeEssayDto {
  /** questionId (string) -> raw points awarded for that question. */
  @IsNotEmptyObject()
  manualScores: Record<string, number>;
}
