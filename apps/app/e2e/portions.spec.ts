import { expect, test } from '@playwright/test'

// The portion picker stays one row on a phone, and a custom amount is typed in a small input.

for (const width of [320, 360, 412]) {
  test(`portions fit one row at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.addInitScript(() => localStorage.setItem('lang', 'en'))
    await page.goto('/recipes/shakshuka')
    const group = page.getByRole('group', { name: /portions/i })
    await expect(group.getByRole('button')).toHaveCount(7)
    const tops = await group.getByRole('button').evaluateAll(buttons => buttons.map(b => Math.round(b.getBoundingClientRect().top)))
    expect(tops).toHaveLength(7)
    expect(new Set(tops).size).toBe(1)
    const box = await group.boundingBox()
    expect(box!.x + box!.width).toBeLessThanOrEqual(width)
  })
}

test('a custom amount opens a small input and scales the recipe', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'))
  await page.goto('/recipes/shakshuka')
  await page.getByRole('button', { name: /custom number of servings/i }).click()
  const input = page.getByRole('spinbutton', { name: /custom number of servings/i })
  await input.fill('8')
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(input).toHaveCount(0)
  await expect(page.getByText('8 servings')).toBeVisible()
  await expect(page.getByRole('button', { name: /custom number of servings/i })).toHaveText('8')
})
