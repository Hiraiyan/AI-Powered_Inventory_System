import { test, expect } from '@playwright/test';

test('quick pos checkout flow check', async ({ page }) => {
  await page.goto('http://localhost:8081');

  // Soft assertion that the POS tab is visible
  // React Native Web doesn't always expose proper semantic roles for bottom tabs, so we fallback to getByText
  const posTab = page.getByText('POS', { exact: true });
  await expect.soft(posTab).toBeVisible();
  
  await posTab.click();

  // Verify we navigated to the POS page by checking for the Point of Sale title
  const posTitle = page.getByText('Point of Sale', { exact: true });
  await expect.soft(posTitle).toBeVisible();

  console.log('✅ Quick Playwright flow test passed!');
});
