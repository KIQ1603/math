import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class GenerateQuestionsDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  prompt: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  count?: number;
}

export class GenerateTheoryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  prompt: string;
}
