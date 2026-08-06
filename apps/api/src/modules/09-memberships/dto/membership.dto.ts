import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateMembershipPlanDto {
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

  @IsNumber()
  @IsPositive()
  price: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsInt()
  @IsPositive()
  durationDays: number;

  @IsOptional()
  @IsObject()
  features?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsIn(['student', 'teacher', 'both'])
  targetRole?: 'student' | 'teacher' | 'both';
}

export class UpdateMembershipPlanDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  price?: number;

  @IsOptional()
  @IsInt()
  @IsPositive()
  durationDays?: number;

  @IsOptional()
  @IsObject()
  features?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsIn(['student', 'teacher', 'both'])
  targetRole?: 'student' | 'teacher' | 'both';
}

export class CreatePaymentDto {
  @IsInt()
  planId: number;

  @IsInt()
  paymentMethodId: number;

  @IsOptional()
  @IsString()
  couponCode?: string;
}

export class ReconcilePaymentDto {
  @IsIn(['pending', 'completed', 'failed', 'refunded'])
  status: 'pending' | 'completed' | 'failed' | 'refunded';

  @IsString()
  @MinLength(1)
  note: string;
}

export class RenewMembershipDto {
  @IsInt()
  @IsPositive()
  days: number;

  @IsString()
  @MinLength(1)
  reason: string;
}

export class CancelMembershipDto {
  @IsString()
  @MinLength(1)
  reason: string;
}
