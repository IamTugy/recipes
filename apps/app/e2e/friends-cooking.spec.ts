import { expect, test, type Page } from '@playwright/test'

// "What friends are cooking": recipes you and your friends cooked lately, each with who cooked it, and a clear state
// for no friends and for no cooking.

const section = (page: Page) => page.getByRole('region', { name: /what friends are cooking/i })
const reply = (page: Page, body: unknown) =>
  page.route('**/api/recipes/friends-cooking', route => route.fulfill({ json: body }))

// The app's service worker would answer the API before page.route sees it.
test.use({ serviceWorkers: 'block' })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'))
})

test('each recipe says who cooked it, you first', async ({ page }) => {
  await page.goto('/')
  await expect(section(page).getByRole('link', { name: /shakshuka/i })).toContainText('You and Omer Katz')
  await expect(section(page).getByRole('link', { name: /six-strand challah/i })).toContainText('Yael Ben-David')
  await expect(section(page).getByRole('link', { name: /malabi/i })).toContainText('Omer Katz and 2 more')
})

test('with no friends it explains how to add them', async ({ page }) => {
  await reply(page, { hasFriends: false, items: [] })
  await page.goto('/')
  await expect(section(page).getByText('See what your friends cook')).toBeVisible()
  await section(page).getByRole('link', { name: /find friends/i }).click()
  await expect(page).toHaveURL(/\/people$/)
})

test('with friends but no cooking it says so', async ({ page }) => {
  await reply(page, { hasFriends: true, items: [] })
  await page.goto('/')
  await expect(section(page).getByText(/none of you finished cooking/i)).toBeVisible()
})
