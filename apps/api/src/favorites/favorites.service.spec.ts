import { Test } from '@nestjs/testing'
import { getModelToken } from '@nestjs/mongoose'
import { FavoritesService } from './favorites.service'
import { Favorite } from './schemas/favorite.schema'
import { Recipe } from '../recipes/schemas/recipe.schema'

describe('FavoritesService', () => {
  const findOneAndUpdate = jest.fn()
  const deleteOne = jest.fn()
  const find = jest.fn()

  const model = { findOneAndUpdate, deleteOne, find }
  const recipeFind = jest.fn()
  const recipeModel = { find: recipeFind }

  beforeEach(() => jest.clearAllMocks())

  async function makeService() {
    const moduleRef = await Test.createTestingModule({
      providers: [
        FavoritesService,
        { provide: getModelToken(Favorite.name), useValue: model },
        { provide: getModelToken(Recipe.name), useValue: recipeModel },
      ],
    }).compile()
    return moduleRef.get(FavoritesService)
  }

  it('add upserts a favorite by userId+recipeId', async () => {
    findOneAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) })
    const service = await makeService()
    await service.add('user_1', 'a')
    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'user_1', recipeId: 'a' },
      { userId: 'user_1', recipeId: 'a' },
      { upsert: true },
    )
  })

  it('remove deletes the favorite by userId+recipeId', async () => {
    deleteOne.mockReturnValue({ exec: jest.fn().mockResolvedValue({}) })
    const service = await makeService()
    await service.remove('user_1', 'a')
    expect(deleteOne).toHaveBeenCalledWith({ userId: 'user_1', recipeId: 'a' })
  })

  it('listIds returns the recipeId of every favorite for a user', async () => {
    find.mockReturnValue({ exec: jest.fn().mockResolvedValue([{ recipeId: 'a' }, { recipeId: 'b' }]) })
    recipeFind.mockReturnValue({ select: () => ({ lean: () => ({ exec: jest.fn().mockResolvedValue([{ _id: 'a' }, { _id: 'b' }]) }) }) })
    const service = await makeService()
    await expect(service.listIds('user_1')).resolves.toEqual(['a', 'b'])
    expect(find).toHaveBeenCalledWith({ userId: 'user_1' })
  })

  it('listIds leaves out favorites whose recipe was deleted', async () => {
    find.mockReturnValue({ exec: jest.fn().mockResolvedValue([{ recipeId: 'a' }, { recipeId: 'gone' }]) })
    recipeFind.mockReturnValue({ select: () => ({ lean: () => ({ exec: jest.fn().mockResolvedValue([{ _id: 'a' }]) }) }) })
    const service = await makeService()
    await expect(service.listIds('user_1')).resolves.toEqual(['a'])
    expect(recipeFind).toHaveBeenCalledWith({ _id: { $in: ['a', 'gone'] }, deletedAt: { $exists: false } })
  })
})
