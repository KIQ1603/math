import { IsNumberString, Length } from 'class-validator';

export class VerifyEmailOtpDto {
  @IsNumberString()
  @Length(6, 6)
  code: string;
}
