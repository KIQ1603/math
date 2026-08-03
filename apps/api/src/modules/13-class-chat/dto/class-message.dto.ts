import { IsInt, IsString, MinLength } from 'class-validator';

export class SendClassMessageDto {
  @IsInt()
  classId: number;

  @IsString()
  @MinLength(1)
  content: string;
}
