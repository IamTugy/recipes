import { expect, test } from '@playwright/test'

// Cooking shrinks to a mini player when the cook goes elsewhere in the app: it shows the recipe, sits above the tab
// bar (which stays), and a tap brings full-screen cooking back.

test('leaving the recipe while cooking leaves a mini player that opens cooking again', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'))
  await page.goto('/recipes/shakshuka')
  await page.getByRole('button', { name: /^start cooking$/i }).click()
  await page.getByRole('link', { name: /go to home/i }).click()
  await expect(page).toHaveURL(/\/$/)

  const player = page.locator('.cook-dark')
  await expect(player).toBeVisible()
  await expect(player.getByText('Shakshuka')).toBeVisible()
  const tabBar = page.getByRole('navigation').filter({ has: page.getByRole('link', { name: /discover/i }) }).last()
  await expect(tabBar).toBeVisible()
  const playerBox = (await player.boundingBox())!
  const tabBox = (await tabBar.boundingBox())!
  expect(playerBox.y + playerBox.height).toBeLessThanOrEqual(tabBox.y)

  await player.getByRole('button', { name: /open cooking/i }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(player).toBeVisible()
})
