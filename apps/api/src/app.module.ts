import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { HealthController } from './health/health.controller'
import { MongoModule } from './mongo/mongo.module'
import { RedisModule } from './redis/redis.module'
import { AuthModule } from './auth/auth.module'
import { RecipesModule } from './recipes/recipes.module'
import { FavoritesModule } from './favorites/favorites.module'
import { AppSignInModule } from './app-sign-in/app-sign-in.module'
import { RatingsModule } from './ratings/ratings.module'
import { NotesModule } from './notes/notes.module'
import { CollectionsModule } from './collections/collections.module'
import { UploadsModule } from './uploads/uploads.module'
import { FeatureRequestsModule } from './feature-requests/feature-requests.module'
import { TranslationsModule } from './translations/translations.module'
import { CookLogModule } from './cook-log/cook-log.module'
import { CookSessionsModule } from './cook-sessions/cook-sessions.module'
import { CookHistoryModule } from './cook-history/cook-history.module'
import { MealPlanModule } from './meal-plan/meal-plan.module'
import { ShareModule } from './share/share.module'
import { RankingModule } from './ranking/ranking.module'
import { JobsModule } from './jobs/jobs.module'
import { FollowsModule } from './follows/follows.module'
import { FriendsModule } from './friends/friends.module'
import { ReportsModule } from './reports/reports.module'
import { NotificationsModule } from './notifications/notifications.module'
import { TimersModule } from './timers/timers.module'
import { CookTogetherModule } from './cook-together/cook-together.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
    MongoModule,
    RedisModule,
    AuthModule,
    RecipesModule,
    FavoritesModule,
    AppSignInModule,
    RatingsModule,
    NotesModule,
    CollectionsModule,
    UploadsModule,
    FeatureRequestsModule,
    TranslationsModule,
    CookLogModule,
    CookSessionsModule,
    CookHistoryModule,
    MealPlanModule,
    ShareModule,
    RankingModule,
    JobsModule,
    FollowsModule,
    FriendsModule,
    ReportsModule,
    NotificationsModule,
    TimersModule,
    CookTogetherModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
