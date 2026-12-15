import { z } from 'zod'

const BASE_URL = process.env.RECIPES_API_BASE_URL ?? 'https://recipes.tugy.dev/api'
const API_KEY = process.env.RECIPES_API_KEY

if (!API_KEY) {
  throw new Error('Set RECIPES_API_KEY to the same key configured on the recipes API')
}

export class RecipesApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function request<T>(path: string, init?: RequestInit, bearer: string = API_KEY!): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${bearer}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new RecipesApiError(res.status, body || `Request to ${path} failed with ${res.status}`)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export function listMyRecipes({ bearer }: { bearer?: string }) {
  return request<unknown[]>('/recipes/mine', undefined, bearer)
}

export function getMyRecipe({ id, bearer }: { id: string; bearer?: string }) {
  return request<unknown>(`/recipes/${encodeURIComponent(id)}`, undefined, bearer)
}

export function listPublicRecipes() {
  return request<unknown[]>('/recipes')
}

export function getPublicRecipe({ id }: { id: string }) {
  return request<unknown>(`/recipes/public/${encodeURIComponent(id)}`)
}

// The API answers with the saved recipe; an agent only needs its id to keep working on it.
const createdRecipeSchema = z.looseObject({ _id: z.string() })

export async function createRecipe({ body, bearer }: { body: Record<string, unknown>; bearer?: string }) {
  const created = createdRecipeSchema.parse(await request<unknown>('/recipes', { method: 'POST', body: JSON.stringify(body) }, bearer))
  return { id: created._id }
}

export function updateRecipe({ id, body, bearer }: { id: string; body: Record<string, unknown>; bearer?: string }) {
  return request<unknown>(`/recipes/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }, bearer)
}

export function submitForReview({ id, bearer }: { id: string; bearer?: string }) {
  return request<unknown>(`/recipes/${encodeURIComponent(id)}/submit`, { method: 'POST' }, bearer)
}

const presignedSchema = z.object({ uploadUrl: z.string(), publicUrl: z.string() })

export async function presignAndUploadPhoto(
  { id, imageBase64, contentType, bearer }: { id: string; imageBase64: string; contentType: string; bearer?: string },
): Promise<string> {
  const { uploadUrl, publicUrl } = presignedSchema.parse(await request<unknown>('/uploads/presign', {
    method: 'POST',
    body: JSON.stringify({ recipeId: id, contentType, purpose: 'recipe' }),
  }, bearer))
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: Buffer.from(imageBase64, 'base64'),
  })
  if (!putRes.ok) throw new RecipesApiError(putRes.status, 'Failed to upload photo to storage')
  return publicUrl
}
