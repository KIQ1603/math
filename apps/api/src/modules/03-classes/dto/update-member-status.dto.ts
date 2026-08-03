import { IsIn } from 'class-validator';

export class UpdateMemberStatusDto {
  @IsIn(['approved', 'rejected'])
  status: 'approved' | 'rejected';
}
