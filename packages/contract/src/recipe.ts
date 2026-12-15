import { z } from 'zod'

// Recipes, as the API accepts them and returns them. Hebrew fields are the unsuffixed ones (`name`, `description`),
// English ones end in `En`, except `title` (English) and `titleHe`, which predate that rule.

export const CATEGORIES = ['breakfast', 'lunch', 'dinner', 'dessert', 'salad', 'soup', 'snack', 'bread', 'sauce'] as const
export const categorySchema = z.enum(CATEGORIES)
export type Category = z.infer<typeof categorySchema>

export const difficultySchema = z.enum(['easy', 'medium', 'hard'])
export type Difficulty = z.infer<typeof difficultySchema>

export const kosherTypeSchema = z.enum(['meat', 'dairy', 'parve'])
export type KosherType = z.infer<typeof kosherTypeSchema>

const text = z.string()
const minutes = z.number().int().min(0)

// An ingredient is either typed ("2 cups flour") or a link to another recipe ("800g of [the dough recipe]").
// Amounts are fractional on purpose: half a spoon is 0.5.
export const ingredientItemSchema = z
  .object({
    amount: z.number().min(0).optional(),
    unit: text.optional(),
    name: text.min(1).optional(),
    nameEn: text.optional(),
    note: text.optional(),
    noteEn: text.optional(),
    linkedRecipeId: text.optional(),
  })
  .refine(item => item.name !== undefined || item.linkedRecipeId !== undefined, {
    message: 'An ingredient needs a name or a linked recipe',
    path: ['name'],
  })
export type IngredientItem = z.infer<typeof ingredientItemSchema>

export const ingredientGroupSchema = z.object({
  group: text.optional(),
  groupEn: text.optional(),
  items: z.array(ingredientItemSchema),
})
export type IngredientGroup = z.infer<typeof ingredientGroupSchema>

export const stepItemSchema = z.object({
  instruction: text.min(1),
  instructionEn: text.optional(),
  timerMinutes: z.number().int().min(1).optional(),
  tip: text.optional(),
  tipEn: text.optional(),
  image: text.optional(),
})
export type StepItem = z.infer<typeof stepItemSchema>

export const stepGroupSchema = z.object({
  title: text.optional(),
  titleEn: text.optional(),
  items: z.array(stepItemSchema),
})
export type StepGroup = z.infer<typeof stepGroupSchema>

// Per 100g, usually estimated by AI; servingWeight is grams per serving.
export const nutritionSchema = z.object({
  calories: z.number().min(0).optional().describe('kcal per 100 g'),
  protein: z.number().min(0).optional().describe('Grams of protein per 100 g'),
  carbs: z.number().min(0).optional().describe('Grams of carbohydrate per 100 g'),
  fat: z.number().min(0).optional().describe('Grams of fat per 100 g'),
  servingWeight: z.number().min(0).optional().describe('Grams in one serving'),
}).describe('Nutrition per 100 g, estimated from the ingredients')
export type Nutrition = z.infer<typeof nutritionSchema>

// A source may have no link: a course or a book, or a site that has since gone offline.
export const sourceSchema = z.object({ title: text.min(1), url: text.min(1).optional() })
export type Source = z.infer<typeof sourceSchema>

// Everything a person edits. Complete: what a recipe must have to be submitted for review.
export const recipeInputSchema = z.object({
  title: text.min(1).describe('English title of the recipe'),
  titleHe: text.optional().describe('Hebrew title'),
  category: categorySchema,
  tags: z.array(text).describe('Hebrew tags'),
  tagsEn: z.array(text).optional().describe('English tags'),
  cuisine: text.optional(),
  image: text.min(1).describe('Photo URL'),
  description: text.min(1).describe('Hebrew description'),
  descriptionEn: text.optional().describe('English description'),
  prepTime: minutes.describe('Minutes'),
  cookTime: minutes.describe('Minutes'),
  servings: z.number().int().min(1),
  difficulty: difficultySchema,
  kosherType: kosherTypeSchema.optional(),
  nutrition: nutritionSchema.optional(),
  ingredients: z.array(ingredientGroupSchema),
  steps: z.array(stepGroupSchema),
  tips: z.array(text).optional().describe('Hebrew tips'),
  tipsEn: z.array(text).optional().describe('English tips'),
  aiGenerated: z.boolean().optional(),
  sources: z.array(sourceSchema).optional(),
})
export type RecipeInput = z.infer<typeof recipeInputSchema>

// POST /recipes and PUT /recipes/:id. A draft may be saved half-written: only the title is required.
export const recipeDraftInputSchema = recipeInputSchema.partial().required({ title: true })
export type RecipeDraftInput = z.infer<typeof recipeDraftInputSchema>

export const recipeStatusSchema = z.enum(['draft', 'pending_review', 'published', 'rejected'])
export type RecipeStatus = z.infer<typeof recipeStatusSchema>

export const qualityFindingSchema = z.object({
  category: text,
  severity: z.enum(['critical', 'major', 'minor']),
  // Reviews from before the split into required fixes and suggestions have no bucket; read them as required.
  bucket: z.enum(['required', 'suggestion']).optional(),
  message: text,
  field: text.optional(),
  suggestedFix: z.record(z.string(), z.unknown()).optional(),
})
export type QualityFinding = z.infer<typeof qualityFindingSchema>

export const qualityReviewSchema = z.object({
  score: z.number(),
  checkedAt: text,
  findings: z.array(qualityFindingSchema),
})
export type QualityReview = z.infer<typeof qualityReviewSchema>

export const duplicateReviewSchema = z.object({
  isDuplicate: z.boolean(),
  matchedRecipeId: text,
  matchedRecipeTitle: text,
  reason: text,
  checkedAt: text,
})
export type DuplicateReview = z.infer<typeof duplicateReviewSchema>

// A recipe as the API returns it (GET /recipes, /recipes/:id, ...). Drafts are stored half-written, so only `id` and
// `title` are certain; everything else is optional, and Mongo may hold null where a field was cleared. Unknown fields
// pass through, so an older client keeps working when the API adds one.
const optional = <T extends z.ZodType>(schema: T) => schema.nullish().transform(value => value ?? undefined)

export const recipeSchema = z.looseObject({
  id: text,
  title: text,
  titleHe: optional(text),
  category: optional(categorySchema),
  tags: optional(z.array(text)),
  tagsEn: optional(z.array(text)),
  cuisine: optional(text),
  image: optional(text),
  description: optional(text),
  descriptionEn: optional(text),
  prepTime: optional(z.number()),
  cookTime: optional(z.number()),
  servings: optional(z.number()),
  difficulty: optional(difficultySchema),
  kosherType: optional(kosherTypeSchema),
  nutrition: optional(nutritionSchema),
  // Items are checked when a recipe is submitted, not when it is read: a draft may hold an empty ingredient row.
  ingredients: optional(z.array(
    z.looseObject({ group: optional(text), groupEn: optional(text), items: z.array(z.looseObject({})) }))),
  steps: optional(z.array(
    z.looseObject({ title: optional(text), titleEn: optional(text), items: z.array(z.looseObject({})) }))),
  source: optional(text),
  aiGenerated: optional(z.boolean()),
  sources: optional(z.array(sourceSchema)),
  hidden: optional(z.boolean()),
  tips: optional(z.array(text)),
  tipsEn: optional(z.array(text)),
  averageRating: optional(z.number()),
  ratingCount: optional(z.number()),
  viewCount: optional(z.number()),
  cookCount: optional(z.number()),
  userCookCount: optional(z.number()),
  createdAt: optional(text),
  ownerId: optional(text),
  ownerName: optional(text),
  status: optional(recipeStatusSchema),
  reviewComment: optional(text),
  currentRevision: optional(z.number()),
  publishedRevision: optional(z.number()),
  qualityReview: optional(qualityReviewSchema),
  duplicateReview: optional(duplicateReviewSchema),
  disputeStatus: optional(z.enum(['none', 'pending', 'approved', 'denied'])),
  disputeMessage: optional(text),
  pendingReview: optional(z.boolean()),
  batchId: optional(text),
  dishGroupId: optional(text),
  dishGroupName: optional(text),
  dishGroupNameHe: optional(text),
})
export type Recipe = z.infer<typeof recipeSchema>

// What someone without an account may read of a published recipe: what it is and how to cook it, and its public
// counts. Never who wrote it (owner id and name), its review and dispute trail, or anything else internal; the API
// copies only these fields for a guest, so a field added to recipes later stays private until it is listed here.
export const GUEST_RECIPE_FIELDS = [
  'id', 'title', 'titleHe', 'category', 'tags', 'tagsEn', 'cuisine', 'image', 'description', 'descriptionEn',
  'prepTime', 'cookTime', 'servings', 'difficulty', 'kosherType', 'nutrition', 'ingredients', 'steps', 'source',
  'aiGenerated', 'sources', 'tips', 'tipsEn', 'averageRating', 'ratingCount', 'viewCount', 'cookCount', 'createdAt',
  'dishGroupId', 'dishGroupName', 'dishGroupNameHe',
  // Always 'published' and its revision number for a guest (drafts are never served); the recipe page reads them to
  // show the published view.
  'status', 'publishedRevision',
] as const satisfies readonly (keyof Recipe)[]
export type GuestRecipeField = (typeof GUEST_RECIPE_FIELDS)[number]

export function toGuestRecipe({ recipe }: { recipe: Record<string, unknown> }): Partial<Record<GuestRecipeField, unknown>> {
  return Object.fromEntries(GUEST_RECIPE_FIELDS.filter(field => field in recipe).map(field => [field, recipe[field]]))
}
