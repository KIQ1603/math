import { IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class RateLessonDto {
  @IsInt()
  @Min(1)
  @Max(5)
  stars: number;
}

export class CreateCommentDto {
  @IsString()
  @MinLength(1)
  content: string;

  @IsOptional()
  @IsInt()
  parentCommentId?: number;
}
