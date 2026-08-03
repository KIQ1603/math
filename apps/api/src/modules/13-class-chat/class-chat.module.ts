import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ClassChatController } from './class-chat.controller';
import { ClassChatGateway } from './class-chat.gateway';
import { ClassChatService } from './class-chat.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [ClassChatController],
  providers: [ClassChatService, ClassChatGateway],
})
export class ClassChatModule {}
