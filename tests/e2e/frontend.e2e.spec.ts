import { test, expect, Page } from '@playwright/test'

test.describe('Frontend', () => {
  let page: Page

  test.beforeAll(async ({ browser }, testInfo) => {
    const context = await browser.newContext()
    page = await context.newPage()
  })

  test('can load homepage', async ({ page }) => {
    await page.goto('http://localhost:3000/blog')
    await expect(page).toHaveTitle(/OrbitumAI Blog/)
    const heading = page.locator('h1').first()
    await expect(heading).toHaveText('Notes on shipping AI systems')
  })
})
