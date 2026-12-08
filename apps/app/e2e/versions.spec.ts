import { expect, test } from '@playwright/test'

// Which version of my own published recipe opens: the published one from everywhere else, my latest (the draft) from
// My recipes. The preview's "Crispy schnitzel" is Noa's, published, with newer changes ("... with lemon").

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'))
})

const title = (page: import('@playwright/test').Page) => page.getByRole('heading', { level: 1 })

test('opened from the published list, my recipe shows its published version', async ({ page }) => {
  await page.goto('/recipes/schnitzel')
  await expect(title(page)).toHaveText('Crispy schnitzel')
  await expect(page.getByText('Published version')).toBeVisible()

  await page.getByRole('button', { name: 'Open my draft' }).click()
  await expect(title(page)).toHaveText('Crispy schnitzel with lemon')
  await expect(page).toHaveURL(/version=draft/)
})

test('opened from My recipes, it shows my latest version', async ({ page }) => {
  await page.goto('/my-recipes')
  await page.getByRole('link', { name: /crispy schnitzel with lemon/i }).first().click()
  await expect(page).toHaveURL(/\/recipes\/schnitzel\?version=draft/)
  await expect(title(page)).toHaveText('Crispy schnitzel with lemon')
})

test('My recipes keeps published recipes in their own section that folds away', async ({ page }) => {
  await page.goto('/my-recipes')
  const section = page.getByRole('button', { name: /published for everyone/i })
  await expect(section).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('link', { name: /shakshuka/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /sabich/i })).toBeVisible()

  await section.click()
  await expect(section).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('link', { name: /shakshuka/i })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /sabich/i })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: /published for everyone/i })).toHaveAttribute('aria-expanded', 'false')
})
