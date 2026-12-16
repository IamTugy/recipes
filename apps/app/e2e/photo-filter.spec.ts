import { expect, test } from '@playwright/test'
import { z } from 'zod'

// My recipes can show only what has a photo, so drafts ready to publish stand out. The preview's "Sabich" draft loses
// its photo here, to have one without.

const recipesSchema = z.array(z.looseObject({ id: z.string(), image: z.string().optional() }))

// The app's service worker would answer after a reload, past the interception below.
test.use({ serviceWorkers: 'block' })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'))
  await page.route('**/api/recipes/mine', async route => {
    const response = await route.fetch()
    const recipes = recipesSchema.parse(await response.json())
    await route.fulfill({ response, json: recipes.map(recipe => (recipe.id === 'sabich' ? { ...recipe, image: undefined } : recipe)) })
  })
})

test('the photo filter shows only recipes with a photo and stays in the address', async ({ page }) => {
  await page.goto('/my-recipes')
  const sabich = page.getByRole('link', { name: /sabich/i })
  const shakshuka = page.getByRole('link', { name: /shakshuka/i })
  const chip = page.getByRole('button', { name: 'With photo' })
  await expect(sabich).toBeVisible()
  await expect(chip).toHaveAttribute('aria-pressed', 'false')

  await chip.click()
  await expect(page).toHaveURL(/\?photo=1$/)
  await expect(chip).toHaveAttribute('aria-pressed', 'true')
  await expect(sabich).toHaveCount(0)
  await expect(shakshuka).toBeVisible()

  await page.reload()
  await expect(shakshuka).toBeVisible()
  await expect(sabich).toHaveCount(0)

  await chip.click()
  await expect(page).toHaveURL(/\/my-recipes$/)
  await expect(sabich).toBeVisible()
})

test('clearing all filters drops the photo filter too', async ({ page }) => {
  // Tablet width: the count line has room for its "Clear filters" button.
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/my-recipes?photo=1')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page).toHaveURL(/\/my-recipes$/)
  await expect(page.getByRole('link', { name: /sabich/i })).toBeVisible()
})
