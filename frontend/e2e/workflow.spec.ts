import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

test('request, brief approval, reference download, and progress survive a refresh', async ({ page, context }) => {
  await page.getByRole('button', { name: /Dark theme/ }).click()
  await page.getByLabel('Project name').fill('Round 3 Website')
  await page.getByLabel('Original project request').fill('Build a responsive website for a small local business with a contact form and a clear service list.')
  await page.getByRole('button', { name: /Submit request to freelancer/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Request sent' })).toBeVisible({ timeout: 6_000 })
  await expect(page.getByText('Round 3 Website').first()).toBeVisible()

  await page.getByRole('button', { name: 'Freelancer', exact: true }).click()
  await page.getByRole('button', { name: 'Prepare brief' }).click()
  await page.getByLabel('Estimated delivery').fill('Three weeks after kickoff')
  await page.getByLabel('Payment terms').fill('30% advance, 40% after design approval, 30% at handover')
  await page.getByRole('button', { name: /Save & send to client/ }).click()

  await page.getByRole('button', { name: 'Client', exact: true }).click()
  await page.getByRole('button', { name: 'Review brief' }).click()
  await page.getByRole('button', { name: 'Approve brief' }).click()
  await expect(page.getByText(/Project reference:/).first()).toBeVisible()

  const [progressPage] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Track your order' }).first().click(),
  ])
  await expect(progressPage.getByRole('heading', { name: 'Track your order.' })).toBeVisible()
  await expect(progressPage.getByText('Round 3 Website').first()).toBeVisible()
  await progressPage.reload()
  await expect(progressPage.getByText('Round 3 Website').first()).toBeVisible()

  await page.reload()
  await page.getByRole('button', { name: /Dark theme/ }).click()
  await expect(page.getByText('Round 3 Website').first()).toBeVisible()
})

test('rejects a short request and recovers from malformed saved data', async ({ page }) => {
  await page.getByRole('button', { name: /Dark theme/ }).click()
  await page.getByLabel('Original project request').fill('Too short')
  await page.getByRole('button', { name: /Submit request to freelancer/ }).click()
  await expect(page.getByText('Please enter at least 20 characters for the client request.')).toBeVisible()

  await page.evaluate(() => localStorage.setItem('briefready_round2_projects_v1', '{broken json'))
  await page.reload()
  await page.getByRole('button', { name: /Dark theme/ }).click()
  await expect(page.getByText('Your submitted requests will appear here.')).toBeVisible()
})

test('refuses a half-configured cloud backend instead of using local demo storage', async ({ page }) => {
  await page.goto('http://127.0.0.1:4174/')
  await expect(page.getByRole('heading', { name: 'Workspace setup incomplete' })).toBeVisible()
  await expect(page.getByText(/will not fall back to demo storage/)).toBeVisible()
})

test('configured shared mode opens the account sign-in gate', async ({ page }) => {
  await page.goto('http://127.0.0.1:4175/')
  await expect(page.getByRole('heading', { name: 'Sign in to BriefReady' })).toBeVisible()
  await expect(page.getByLabel('Email address')).toBeVisible()
})
