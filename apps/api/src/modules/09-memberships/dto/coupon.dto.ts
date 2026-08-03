import { IsBoolean, IsIn, IsInt, IsISO8601, IsNumber, IsOptional, IsPositive, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateCouponDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code: string;

  @IsIn(['percent', 'fixed_amount'])
  discountType: 'percent' | 'fixed_amount';

  @IsNumber()
  @IsPositive()
  discountValue: number;

  // NULL/omitted = applies to every plan — never a multi-select (docs/db.dbml).
  @IsOptional()
  @IsInt()
  applicablePlanId?: number;

  @IsOptional()
  @IsInt()
  @IsPositive()
  maxUses?: number;

  @IsOptional()
  @IsISO8601()
  validFrom?: string;

  @IsOptional()
  @IsISO8601()
  validTo?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCouponDto {
  @IsOptional()
  @IsIn(['percent', 'fixed_amount'])
  discountType?: 'percent' | 'fixed_amount';

  @IsOptional()
  @IsNumber()
  @IsPositive()
  discountValue?: number;

  // Explicit null clears it back to "applies to every plan" — undefined leaves untouched.
  @IsOptional()
  applicablePlanId?: number | null;

  @IsOptional()
  maxUses?: number | null;

  @IsOptional()
  validFrom?: string | null;

  @IsOptional()
  validTo?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
