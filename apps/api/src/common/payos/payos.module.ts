import { Global, Module } from '@nestjs/common';
import { PayosService } from './payos.service';

@Global()
@Module({
  providers: [PayosService],
  exports: [PayosService],
})
export class PayosModule {}
