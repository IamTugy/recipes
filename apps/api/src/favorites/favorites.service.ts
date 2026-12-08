import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { Favorite, FavoriteDocument } from './schemas/favorite.schema'
import { Recipe, RecipeDocument } from '../recipes/schemas/recipe.schema'

@Injectable()
export class FavoritesService {
  constructor(
    @InjectModel(Favorite.name) private readonly favoriteModel: Model<FavoriteDocument>,
    @InjectModel(Recipe.name) private readonly recipeModel: Model<RecipeDocument>,
  ) {}

  async add(userId: string, recipeId: string): Promise<void> {
    await this.favoriteModel
      .findOneAndUpdate({ userId, recipeId }, { userId, recipeId }, { upsert: true })
      .exec()
  }

  async remove(userId: string, recipeId: string): Promise<void> {
    await this.favoriteModel.deleteOne({ userId, recipeId }).exec()
  }

  // A favorite outlives its recipe when the recipe is deleted; leave those out, or every app load asks for a recipe
  // that answers 404 (the offline warm-up fetches each favorite).
  async listIds(userId: string): Promise<string[]> {
    const favorites = await this.favoriteModel.find({ userId }).exec()
    const ids = favorites.map(f => f.recipeId)
    if (ids.length === 0) return []
    const live = await this.recipeModel.find({ _id: { $in: ids }, deletedAt: { $exists: false } }).select('_id').lean().exec()
    const liveIds = new Set(live.map(r => String(r._id)))
    return ids.filter(id => liveIds.has(id))
  }
}
