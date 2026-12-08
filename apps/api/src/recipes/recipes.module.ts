import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { Recipe, RecipeSchema } from './schemas/recipe.schema'
import { RecipeRevision, RecipeRevisionSchema } from './schemas/recipe-revision.schema'
import { Rating, RatingSchema } from '../ratings/schemas/rating.schema'
import { RecipesService } from './recipes.service'
import { RecipesController } from './recipes.controller'
import { ActivityLogModule } from '../activity-log/activity-log.module'
import { CookLogModule } from '../cook-log/cook-log.module'
import { UsersModule } from '../users/users.module'
import { AiModule } from '../ai/ai.module'
import { JobsModule } from '../jobs/jobs.module'
import { RecipeImportController } from './import/recipe-import.controller'
import { RecipeImportService } from './import/recipe-import.service'
import { NutritionController } from './nutrition/nutrition.controller'
import { NutritionService } from './nutrition/nutrition.service'
import { RecipeAiGenerateController } from './ai-generate/recipe-ai-generate.controller'
import { RecipeAiGenerateService } from './ai-generate/recipe-ai-generate.service'
import { RecipeQualityService } from './quality/recipe-quality.service'
import { RecipeSimilarityService } from './similarity/recipe-similarity.service'
import { DishGroup, DishGroupSchema } from './schemas/dish-group.schema'
import { RecipeGroupingService } from './grouping/recipe-grouping.service'
import { FollowsModule } from '../follows/follows.module'
import { FriendsModule } from '../friends/friends.module'
import { ReportsModule } from '../reports/reports.module'

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Recipe.name, schema: RecipeSchema },
      { name: RecipeRevision.name, schema: RecipeRevisionSchema },
      { name: Rating.name, schema: RatingSchema },
      { name: DishGroup.name, schema: DishGroupSchema },
    ]),
    ActivityLogModule,
    CookLogModule,
    UsersModule,
    AiModule,
    JobsModule,
    FollowsModule,
    FriendsModule,
    ReportsModule,
  ],
  providers: [RecipesService, RecipeImportService, NutritionService, RecipeAiGenerateService, RecipeQualityService, RecipeSimilarityService, RecipeGroupingService],
  controllers: [RecipesController, RecipeImportController, NutritionController, RecipeAiGenerateController],
  exports: [RecipesService],
})
export class RecipesModule {}
