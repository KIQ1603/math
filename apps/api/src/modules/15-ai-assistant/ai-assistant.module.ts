import { Module } from '@nestjs/common';
import { MembershipsModule } from '../09-memberships/memberships.module';
import { AiAssistantController } from './ai-assistant.controller';
import { AiAssistantService } from './ai-assistant.service';
import { AiProviderService } from './ai-provider.service';

@Module({
  imports: [MembershipsModule],
  controllers: [AiAssistantController],
  providers: [AiAssistantService, AiProviderService],
  // AiProviderService (provider/model/key lookup + the actual HTTP call) is
  // reused by the admin content-generation module — see 20-ai-content.
  exports: [AiProviderService],
})
export class AiAssistantModule {}
