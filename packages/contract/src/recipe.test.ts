import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { load } from 'js-yaml'
import { z } from 'zod'
import { recipeDraftInputSchema, recipeInputSchema, recipeSchema, toGuestRecipe } from './recipe.ts'

const recipeSeedShape = z.looseObject({
  steps: z.array(z.looseObject({ items: z.array(z.looseObject({ instruction: z.string() })) })),
})

const SEED_DIR = join(import.meta.dirname, '../../../apps/app/src/data/recipes')
const seeds = readdirSync(SEED_DIR)
  .filter(file => file.endsWith('.yaml'))
  .map(file => ({ file, recipe: load(readFileSync(join(SEED_DIR, file), 'utf8')) }))

test('there are seed recipes to check', () => {
  assert.ok(seeds.length > 100)
})

// 18 seed files start with an empty step row (written straight into the seed, never through the API, which refuses it).
// Dropping empty rows is the one fix-up they need; anything else failing means the schema and the data disagree.
const withoutEmptySteps = (recipe: unknown) => {
  const { steps, ...rest } = recipeSeedShape.parse(recipe)
  return { ...rest, steps: steps.map(group => ({ ...group, items: group.items.filter(item => item.instruction !== '') })) }
}

// A seed recipe may have no photo: the generated ones were removed, and the app shows its no-photo state instead.
const seedInputSchema = recipeInputSchema.partial({ image: true })

test('every seed recipe is a complete recipe input', () => {
  const failures = seeds.flatMap(({ file, recipe }) => {
    const result = seedInputSchema.safeParse(withoutEmptySteps(recipe))
    return result.success ? [] : [`${file}: ${result.error.issues.map(i => `${i.path.join('.')} ${i.message}`).join('; ')}`]
  })
  assert.deepEqual(failures, [])
})

test('every seed recipe reads back as an API recipe', () => {
  const failures = seeds.filter(({ recipe }) => !recipeSchema.safeParse(recipe).success).map(({ file }) => file)
  assert.deepEqual(failures, [])
})

test('a draft needs only a title, and keeps the kosher type', () => {
  assert.deepEqual(recipeDraftInputSchema.parse({ title: 'Soup', kosherType: 'parve' }), { title: 'Soup', kosherType: 'parve' })
  assert.equal(recipeDraftInputSchema.safeParse({ kosherType: 'parve' }).success, false)
})

test('unknown fields are dropped from input', () => {
  assert.deepEqual(recipeDraftInputSchema.parse({ title: 'Soup', ownerId: 'someone-else' }), { title: 'Soup' })
})

test('an ingredient needs a name or a linked recipe', () => {
  const draft = (item: object) => recipeDraftInputSchema.safeParse({ title: 'x', ingredients: [{ items: [item] }] }).success
  assert.equal(draft({ name: 'Flour', amount: 0.5 }), true)
  assert.equal(draft({ linkedRecipeId: 'dough', amount: 800, unit: 'g' }), true)
  assert.equal(draft({ amount: 1, unit: 'pcs' }), false)
})

test('the API read schema turns null into missing and keeps unknown fields', () => {
  const recipe = recipeSchema.parse({ id: 'r1', title: 'Soup', cuisine: null, futureField: 1 })
  assert.equal(recipe.cuisine, undefined)
  assert.equal(recipe.futureField, 1)
})

test('a guest reads the recipe and its counts, never its owner or review trail', () => {
  const guest = toGuestRecipe({
    recipe: {
      id: 'r1', title: 'Shakshuka', steps: [], averageRating: 4.5, ownerId: 'user_1', ownerName: 'Dana Levi',
      reviewComment: 'needs work', qualityReview: { score: 3 }, disputeMessage: 'mine', batchId: 'b1', hidden: false,
      status: 'published', userCookCount: 2, somethingNew: 'secret',
    },
  })
  assert.deepEqual(guest, { id: 'r1', title: 'Shakshuka', steps: [], averageRating: 4.5, status: 'published' })
})

test('a source may have no link, but never an empty one', () => {
  assert.deepEqual(recipeDraftInputSchema.parse({ title: 'Maamoul', sources: [{ title: 'A baking course' }] }).sources, [{ title: 'A baking course' }])
  assert.throws(() => recipeDraftInputSchema.parse({ title: 'Maamoul', sources: [{ title: 'A baking course', url: '' }] }))
})
