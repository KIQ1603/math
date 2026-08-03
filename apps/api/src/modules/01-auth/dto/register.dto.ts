import { IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'password must contain at least one letter and one digit',
  })
  password: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  fullName?: string;

  @IsIn(['student', 'teacher'])
  roleCode: 'student' | 'teacher';
}
