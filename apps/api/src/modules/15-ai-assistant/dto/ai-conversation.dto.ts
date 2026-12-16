import { IsIn, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

export class SendAiMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  content: string;

  @IsOptional()
  @IsUrl()
  imageUrl?: string;
}

export class MessageFeedbackDto {
  @IsIn(['helpful', 'not_helpful'])
  feedback: 'helpful' | 'not_helpful';
}
