import { Test } from '@nestjs/testing'
import { INestApplication } from '@nestjs/common'
import request from 'supertest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { AppModule } from '../src/app.module'

// No real Redis runs in tests; the real ioredis client would keep a reconnect
// timer open and prevent Jest from exiting after the suite finishes.
jest.mock('ioredis', () => require('ioredis-mock'))

jest.mock('@clerk/backend', () => ({
  verifyToken: jest.fn().mockResolvedValue({ sub: 'user_1' }),
  createClerkClient: jest.fn(() => ({
    users: {
      getUser: jest
        .fn()
        .mockResolvedValue({ emailAddresses: [{ emailAddress: 'a@b.com' }], firstName: 'A' }),
    },
  })),
}))

describe('Recipes flow (e2e)', () => {
  let app: INestApplication
  let mongod: MongoMemoryServer

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create()
    process.env.MONGO_URI = mongod.getUri()
    process.env.REDIS_URL = 'redis://localhost:6379'
    process.env.CLERK_SECRET_KEY = 'sk_test_xxx'

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile()
    app = moduleRef.createNestApplication()
    await app.init()
  })

  afterAll(async () => {
    await app.close()
    await mongod.stop()
  })

  it('lets a guest read the published cookbook, and nothing else', async () => {
    const recipeModel = app.get('RecipeModel')
    const published = await recipeModel.create({
      slug: 'guest-visible', title: 'Guest Visible', tags: [], ingredients: [], steps: [], ownerId: 'user_9',
      status: 'published', currentRevision: 1, publishedRevision: 1, reviewComment: 'internal note',
    })
    const draft = await recipeModel.create({
      slug: 'guest-draft', title: 'Private Draft', tags: [], ingredients: [], steps: [], ownerId: 'user_9',
      status: 'draft', currentRevision: 1,
    })
    const server = app.getHttpServer()

    const list = await request(server).get('/recipes').expect(200)
    expect(list.body.map((r: { title: string }) => r.title)).toEqual(['Guest Visible'])
    expect(list.body[0]).not.toHaveProperty('ownerId')
    expect(list.body[0]).not.toHaveProperty('ownerName')
    expect(list.body[0]).not.toHaveProperty('reviewComment')

    const one = await request(server).get(`/recipes/${published.id}`).expect(200)
    expect(one.body.title).toBe('Guest Visible')
    expect(one.body).not.toHaveProperty('ownerId')
    await request(server).get(`/recipes/${draft.id}`).expect(404)

    await request(server).get('/recipes/mine').expect(401)
    await request(server).get('/favorites').expect(401)
    await request(server).post('/recipes').send({ title: 'x' }).expect(401)
    await request(server).put(`/recipes/${published.id}`).send({ title: 'x' }).expect(401)

    await recipeModel.deleteMany({ _id: { $in: [published.id, draft.id] } })
  })

  it('serves recipes and logs a view for authenticated requests', async () => {
    const recipeModel = app.get('RecipeModel')
    const recipe = await recipeModel.create({
      slug: 'test-recipe',
      title: 'Test Recipe',
      category: 'dessert',
      image: 'https://assets.tugy.dev/test.jpg',
      description: 'A test',
      prepTime: 5,
      cookTime: 10,
      servings: 2,
      difficulty: 'easy',
      tags: [],
      ingredients: [],
      steps: [],
      status: 'published',
      currentRevision: 1,
      publishedRevision: 1,
    })

    const listRes = await request(app.getHttpServer())
      .get('/recipes')
      .set('Authorization', 'Bearer faketoken')
      .expect(200)
    expect(listRes.body).toHaveLength(1)

    await request(app.getHttpServer())
      .get(`/recipes/${recipe.id}`)
      .set('Authorization', 'Bearer faketoken')
      .expect(200)

    const activityModel = app.get('ActivityLogModel')
    const logs = await activityModel.find({ action: 'recipe_viewed' })
    expect(logs).toHaveLength(1)
    expect(logs[0].userId).toBe('user_1')
    expect(logs[0].recipeId).toBe(recipe.id)
  })
})
