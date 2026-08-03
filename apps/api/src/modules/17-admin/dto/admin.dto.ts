import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateUserByAdminDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  fullName?: string;

  @IsIn(['teacher', 'admin'])
  roleCode: 'teacher' | 'admin';
}

export class UpdateUserStatusDto {
  @IsBoolean()
  isActive: boolean;
}

export class UpdateUserRoleDto {
  @IsIn(['student', 'teacher', 'admin'])
  roleCode: 'student' | 'teacher' | 'admin';
}

export class UpsertSettingDto {
  @IsString()
  value: string;
}

export class BroadcastNotificationDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title: string;

  @IsOptional()
  @IsString()
  body?: string;

  @IsOptional()
  @IsIn(['student', 'teacher', 'admin'])
  roleFilter?: 'student' | 'teacher' | 'admin';
}

export class CreateExamCategoryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code: string;

  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsInt()
  programTypeId?: number;

  @IsIn(['class', 'library'])
  scope: 'class' | 'library';

  @IsOptional()
  @IsInt()
  orderIndex?: number;
}

export class UpdateExamCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsInt()
  programTypeId?: number;

  @IsOptional()
  @IsIn(['class', 'library'])
  scope?: 'class' | 'library';

  @IsOptional()
  @IsInt()
  orderIndex?: number;
}

export class CreateDifficultyLevelDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code: string;

  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsInt()
  orderIndex?: number;
}

export class UpdateDifficultyLevelDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsInt()
  orderIndex?: number;
}

export class CreatePaymentMethodDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code: string;

  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdatePaymentMethodDto {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
