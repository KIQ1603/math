import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { createValidationPipe } from './common/pipes/validation-pipe.factory';
import { RedisIoAdapter } from './modules/13-class-chat/redis-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.enableCors({ origin: configService.get<string[]>('corsOrigin'), credentials: true });
  app.useGlobalPipes(createValidationPipe());

  // Behind a proxy every request otherwise appears to come from the proxy's
  // IP, which would make all anonymous users share one rate limit.
  const trustProxy = configService.get<number>('trustProxy');
  if (trustProxy) app.getHttpAdapter().getInstance().set('trust proxy', trustProxy);

  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  const port = configService.get<number>('port') ?? 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`MathVerse API listening on port ${port}`);
}

bootstrap();
