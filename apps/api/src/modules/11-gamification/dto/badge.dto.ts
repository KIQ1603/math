import { IsIn, IsInt, IsOptional, IsPositive, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateBadgeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code: string;

  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  iconUrl?: string;

  @IsIn(['exp_total', 'streak_days', 'lessons_completed'])
  conditionType: 'exp_total' | 'streak_days' | 'lessons_completed';

  @IsInt()
  @IsPositive()
  conditionValue: number;
}
