import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
// Aliased: this app already has its own domain module named ScheduleModule
// (12-schedule, "Lịch học") — this is @nestjs/schedule's Cron infrastructure.
import { ScheduleModule as CronModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { UserThrottlerGuard } from './common/guards/user-throttler.guard';
import configuration from './config/configuration';
import { validateEnv } from './config/env.validation';
import { PrismaModule } from './prisma/prisma.module';
import { CacheModule } from './common/cache/cache.module';
import { MailModule } from './common/mail/mail.module';
import { PayosModule } from './common/payos/payos.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { TenantGuard } from './common/guards/tenant.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { AuthModule } from './modules/01-auth/auth.module';
import { UsersModule } from './modules/02-users/users.module';
import { ClassesModule } from './modules/03-classes/classes.module';
import { CurriculumModule } from './modules/04-curriculum/curriculum.module';
import { QuestionsModule } from './modules/05-questions/questions.module';
import { PracticeModule } from './modules/06-practice/practice.module';
import { AssignmentsModule } from './modules/07-assignments/assignments.module';
import { ExamsModule } from './modules/08-exams/exams.module';
import { NotificationsModule } from './modules/10-notifications/notifications.module';
import { GamificationModule } from './modules/11-gamification/gamification.module';
import { ScheduleModule } from './modules/12-schedule/schedule.module';
import { ClassChatModule } from './modules/13-class-chat/class-chat.module';
import { LessonSocialModule } from './modules/14-lesson-social/lesson-social.module';
import { AiAssistantModule } from './modules/15-ai-assistant/ai-assistant.module';
import { MembershipsModule } from './modules/09-memberships/memberships.module';
import { StatisticsModule } from './modules/16-statistics/statistics.module';
import { AdminModule } from './modules/17-admin/admin.module';
import { AnalyticsModule } from './modules/18-analytics/analytics.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
    }),
    PrismaModule,
    CacheModule,
    MailModule,
    PayosModule,
    CronModule.forRoot(),
    // Default budget per minute; sensitive routes tighten it with @Throttle().
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 600 }]),
    AuthModule,
    UsersModule,
    ClassesModule,
    CurriculumModule,
    QuestionsModule,
    PracticeModule,
    AssignmentsModule,
    ExamsModule,
    NotificationsModule,
    GamificationModule,
    ScheduleModule,
    ClassChatModule,
    LessonSocialModule,
    AiAssistantModule,
    MembershipsModule,
    StatisticsModule,
    AdminModule,
    AnalyticsModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: UserThrottlerGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
