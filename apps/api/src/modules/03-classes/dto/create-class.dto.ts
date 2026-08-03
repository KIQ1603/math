import { IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateClassDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  // Optional — a teacher's class doesn't have to be tied to any specific
  // curriculum program (per explicit product decision, not every class needs one).
  @IsOptional()
  @IsInt()
  programTypeId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  subject?: string;
}
