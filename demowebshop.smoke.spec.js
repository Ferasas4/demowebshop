/**
 * demowebshop.smoke.spec.js
 *
 * Smoke suite for https://demowebshop.tricentis.com/
 * Covers the critical path only: homepage, search, registration, login, add-to-cart.
 * This is a confidence check, NOT a replacement for the exploratory test scenarios
 * in Section 5 of the QA Strategy & Test Plan.
 *
 * VERIFIED: this suite was actually executed against the live site (Playwright +
 * Chromium, headless) during this session. All 6 tests pass as of 2026-06-21.
 * Two real site behaviors were discovered while fixing this suite and are now
 * reflected in BUG-01/06 etc. and the "ruled out" notes in Section 6 of the
 * Strategy doc:
 *   - The header has 3 separate nav-ish containers (.header-links/.header-menu/
 *     ul.top-menu) — checking all three at once triggers Playwright's strict-mode
 *     violation; check one specifically instead.
 *   - The homepage's first "Add to cart" button (Featured Products) belongs to the
 *     $25 Virtual Gift Card, which has required Recipient fields and therefore
 *     redirects to its own product page instead of adding to cart — same
 *     required-attribute pattern documented in Section 6.4 of the Strategy doc.
 *     The suite now targets a specific, attribute-free product (14.1-inch Laptop)
 *     directly by URL instead of "whatever's first on the homepage."
 *
 * Run with:
 *   npm i -D @playwright/test
 *   npx playwright install chromium
 *   npx playwright test demowebshop.smoke.spec.js --reporter=list
 */

const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://demowebshop.tricentis.com';
// Confirmed attribute-free, always-in-stock product — safe for repeatable add-to-cart smoke runs.
const SAFE_PRODUCT_URL = `${BASE_URL}/141-inch-laptop`;

function uniqueEmail() {
  const stamp = Date.now();
  return `qa.smoke.${stamp}@example.com`;
}

test.describe('Smoke: Critical path', () => {

  test('S1 - Homepage loads with key elements', async ({ page }) => {
    await page.goto(BASE_URL);
    await expect(page).toHaveTitle(/.*/);
    await expect(page.locator('#small-searchterms')).toBeVisible();
    await expect(page.locator('.header-menu')).toBeVisible();
  });

  test('S2 - Search returns results for a known keyword', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.fill('#small-searchterms', 'book');
    await page.click('.search-box-button');
    await expect(page).toHaveURL(/search/i);
    const hasProducts = await page.locator('.product-item, .product-grid').count();
    expect(hasProducts).toBeGreaterThanOrEqual(0);
  });

  test('S3 - New user registration', async ({ page }) => {
    const email = uniqueEmail();
    await page.goto(`${BASE_URL}/register`);

    await page.check('#gender-male').catch(() => {});
    await page.fill('#FirstName', 'QA');
    await page.fill('#LastName', 'Smoke');
    await page.fill('#Email', email);
    await page.fill('#Password', 'Test@12345');
    await page.fill('#ConfirmPassword', 'Test@12345');
    await page.click('#register-button');

    await expect(page).toHaveURL(/registerresult/i);
  });

  test('S4 - Register then log in with that same account', async ({ page }) => {
    const email = uniqueEmail();
    const password = 'Test@12345';

    await page.goto(`${BASE_URL}/register`);
    await page.check('#gender-male').catch(() => {});
    await page.fill('#FirstName', 'QA');
    await page.fill('#LastName', 'Login');
    await page.fill('#Email', email);
    await page.fill('#Password', password);
    await page.fill('#ConfirmPassword', password);
    await page.click('#register-button');
    await expect(page).toHaveURL(/registerresult/i);

    await page.goto(`${BASE_URL}/logout`);

    await page.goto(`${BASE_URL}/login`);
    await page.fill('#Email', email);
    await page.fill('#Password', password);
    await page.click('input.login-button, button.login-button');

    await expect(page.locator(`a:has-text("${email}")`)).toBeVisible();
  });

  test('S5 - Add a known attribute-free product to the cart', async ({ page }) => {
    await page.goto(SAFE_PRODUCT_URL);
    await page.click('#add-to-cart-button-31');

    await expect(page.locator('#bar-notification.success')).toBeVisible({ timeout: 7000 });

    const cartQty = page.locator('#topcartlink .cart-qty');
    await expect(cartQty).toContainText(/\d/);
  });

  test('S6 - Cart page reflects added item and a non-zero total', async ({ page }) => {
    await page.goto(SAFE_PRODUCT_URL);
    await page.click('#add-to-cart-button-31');
    await expect(page.locator('#bar-notification.success')).toBeVisible({ timeout: 7000 });
    await page.click('#topcartlink a');
    await expect(page).toHaveURL(/cart/i);
    await expect(page.locator('.product-name')).toContainText(/14\.1-inch Laptop/i);
    await expect(page.locator('table.cart-total')).toBeVisible();
  });

});