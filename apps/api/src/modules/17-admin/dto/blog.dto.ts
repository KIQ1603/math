import { IsIn, IsObject, IsOptional, IsString, IsUrl, MinLength } from 'class-validator';

export class CreateBlogPostDto {
  @IsString()
  @MinLength(1)
  title: string;

  @IsOptional()
  @IsUrl()
  coverImageUrl?: string;

  @IsString()
  @MinLength(1)
  content: string;

  @IsOptional()
  @IsIn(['draft', 'published'])
  status?: 'draft' | 'published';

  @IsOptional()
  @IsObject()
  socialShareStatus?: Record<string, unknown>;
}

export class UpdateBlogPostDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsUrl()
  coverImageUrl?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  content?: string;

  @IsOptional()
  @IsIn(['draft', 'published'])
  status?: 'draft' | 'published';

  @IsOptional()
  @IsObject()
  socialShareStatus?: Record<string, unknown>;
}
