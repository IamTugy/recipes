import { expect, test } from '@playwright/test'

// Friends, Instagram style: you ask, they accept.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'en'))
})

test('the friends page lists requests to you, friends and requests you sent', async ({ page }) => {
  await page.goto('/people')
  await expect(page.getByRole('heading', { name: /friend requests/i })).toBeVisible()
  await expect(page.getByText('Dana Levi')).toBeVisible()
  await expect(page.getByRole('heading', { name: /^friends/i, level: 2 })).toBeVisible()
  await expect(page.getByText('Omer Katz')).toBeVisible()
  await expect(page.getByRole('heading', { name: /requests you sent/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /cancel friend request/i })).toBeVisible()
})

test('accepting a request makes you friends', async ({ page }) => {
  await page.goto('/people')
  const row = page.getByRole('listitem').filter({ hasText: 'Dana Levi' })
  await row.getByRole('button', { name: /^accept$/i }).click()
  await expect(row.getByRole('button', { name: /^friends$/i })).toBeVisible()
})

test('adding someone sends a request that waits', async ({ page }) => {
  await page.goto('/people')
  await page.getByRole('searchbox').fill('Da')
  const row = page.getByRole('listitem').filter({ hasText: 'Omer Katz' })
  await expect(row).toBeVisible()
  await page.goto('/chef/user_someone')
  await page.getByRole('button', { name: /add friend/i }).click()
  await expect(page.getByRole('button', { name: /cancel friend request/i })).toBeVisible()
})

test('a friend request can be answered from the notifications', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /notifications/i }).first().click()
  await expect(page.getByText('Dana Levi wants to be your friend')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: /^accept$/i }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: /^friends$/i })).toBeVisible()
})
