import { IsInt, IsOptional, IsString, Max, Min, MinLength, MaxLength } from 'class-validator';

export class RateLessonDto {
  @IsInt()
  @Min(1)
  @Max(5)
  stars: number;
}

export class CreateCommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content: string;

  @IsOptional()
  @IsInt()
  parentCommentId?: number;
}
