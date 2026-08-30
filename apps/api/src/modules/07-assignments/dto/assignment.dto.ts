import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

export class CreateAssignmentDto {
  @IsInt()
  classId: number;

  @IsString()
  @MinLength(1)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsISO8601()
  dueDate?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @IsOptional()
  @IsBoolean()
  allowLateSubmit?: boolean;

  // null = unlimited resubmissions; omitted on create defaults to 1 (schema default).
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
}

export class UpdateAssignmentDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsISO8601()
  dueDate?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @IsOptional()
  @IsBoolean()
  allowLateSubmit?: boolean;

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
}

export class UpdateAssignmentStatusDto {
  @IsIn(['draft', 'published', 'closed'])
  status: 'draft' | 'published' | 'closed';
}

export class AttachAssignmentQuestionDto {
  @IsInt()
  questionId: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;
}

export class SubmitAssignmentDto {
  // Plain @IsObject, not @IsNotEmptyObject — submitting having answered
  // nothing at all (score 0) must still be allowed, not rejected.
  @IsObject()
  answers: Record<string, unknown>;
}

export class GradeSubmissionDto {
  @IsNumber()
  @Min(0)
  manualScore: number;

  @IsOptional()
  @IsString()
  teacherFeedback?: string;
}
