import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class TrackPageviewDto {
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  path: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  referrer?: string;

  @IsOptional()
  @IsIn(['desktop', 'mobile', 'tablet'])
  deviceType?: 'desktop' | 'mobile' | 'tablet';
}
