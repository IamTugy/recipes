import { expect, test, type Page } from '@playwright/test'

// System back, as the Android app does it (the WebView goes back in history): it closes what is open over the screen
// first, then goes back a screen.

const button = (page: Page, name: RegExp) => page.getByRole('button', { name }).first()
const dialog = (page: Page) => page.getByRole('dialog')

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'))
})

async function openRecipeFromHome(page: Page) {
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await page.goto('/recipes/shakshuka')
  await expect(button(page, /^start cooking$/i)).toBeVisible()
}

const overlays: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'cook together', open: page => button(page, /cook together/i).click() },
  { name: 'notifications', open: page => button(page, /notifications/i).click() },
  { name: 'recipe actions', open: page => button(page, /more actions/i).click() },
  { name: 'add a recipe', open: page => button(page, /new recipe/i).click() },
]

for (const { name, open } of overlays) {
  test(`back closes ${name}, then goes back a screen`, async ({ page }) => {
    await openRecipeFromHome(page)
    await open(page)
    await expect(dialog(page).or(page.getByRole('menu')).first()).toBeVisible()

    await page.goBack()
    await expect(dialog(page)).toHaveCount(0)
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(page).toHaveURL(/\/recipes\/shakshuka$/)

    await page.goBack()
    await expect(page).toHaveURL(/\/$/)
  })
}

test('closing a sheet by hand leaves no extra back step', async ({ page }) => {
  await openRecipeFromHome(page)
  await button(page, /notifications/i).click()
  await expect(dialog(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)

  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
})

test('back from full-screen cooking shrinks it to the bar and keeps cooking', async ({ page }) => {
  await openRecipeFromHome(page)
  await button(page, /^start cooking$/i).click()
  await page.getByRole('link', { name: /go to home/i }).click()
  await page.locator('.cook-dark').click()
  await expect(dialog(page)).toBeVisible()

  await page.goBack()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator('.cook-dark')).toBeVisible()
})

test('a screen opened directly goes back to Home', async ({ page }) => {
  await page.goto('/recipes/shakshuka')
  await expect(button(page, /^start cooking$/i)).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
})

test('edit in the recipe actions opens the editor, and back returns to the recipe', async ({ page }) => {
  await openRecipeFromHome(page)
  await button(page, /more actions/i).click()
  await page.getByRole('menu').getByRole('button', { name: /^edit$/i }).click()
  await expect(page).toHaveURL(/\/recipes\/shakshuka\/edit$/)
  await expect(page.getByRole('menu')).toHaveCount(0)

  await page.goBack()
  await expect(page).toHaveURL(/\/recipes\/shakshuka$/)
})
