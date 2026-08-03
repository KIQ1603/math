import { IsIn, IsInt, IsObject, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateQuestionDto {
  @IsInt()
  questionTypeId: number;

  @IsInt()
  difficultyLevelId: number;

  // Optional — a teacher can leave a question unfiled under any chapter/topic.
  @IsOptional()
  @IsIn(['chapter', 'topic'])
  parentType?: 'chapter' | 'topic' | null;

  @IsOptional()
  @IsInt()
  parentId?: number | null;

  @IsString()
  @MinLength(1)
  content: string;

  @IsOptional()
  @IsObject()
  options?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  correctAnswer?: Record<string, unknown>;

  @IsString()
  @MinLength(1)
  solution: string;

  // Only admin may pass 'system' — enforced in QuestionsService.create, not
  // here, since it needs the caller's role to validate.
  @IsOptional()
  @IsIn(['system', 'teacher'])
  ownerScope?: 'system' | 'teacher';
}

export class UpdateQuestionDto {
  @IsOptional()
  @IsInt()
  questionTypeId?: number;

  @IsOptional()
  @IsInt()
  difficultyLevelId?: number;

  // Explicit null clears an existing chapter/topic assignment; undefined
  // (field omitted) leaves it untouched — same distinction as CreateQuestionDto.
  @IsOptional()
  @IsIn(['chapter', 'topic'])
  parentType?: 'chapter' | 'topic' | null;

  @IsOptional()
  @IsInt()
  parentId?: number | null;

  @IsOptional()
  @IsString()
  @MinLength(1)
  content?: string;

  @IsOptional()
  @IsObject()
  options?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  correctAnswer?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MinLength(1)
  solution?: string;
}
