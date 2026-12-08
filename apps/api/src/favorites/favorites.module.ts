import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { Favorite, FavoriteSchema } from './schemas/favorite.schema'
import { Recipe, RecipeSchema } from '../recipes/schemas/recipe.schema'
import { FavoritesService } from './favorites.service'
import { FavoritesController } from './favorites.controller'
import { ActivityLogModule } from '../activity-log/activity-log.module'

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Favorite.name, schema: FavoriteSchema },
      { name: Recipe.name, schema: RecipeSchema },
    ]),
    ActivityLogModule,
  ],
  providers: [FavoritesService],
  controllers: [FavoritesController],
})
export class FavoritesModule {}
