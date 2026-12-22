import { expect, test } from './fixtures';

// From a study to the Up Next films it put on the list, recorded as
// demos/study-leads-to.{mp4,gif}: the rail link, the section and the jump to a card.
test('study leads to', async ({ page, pause }) => {
  await page.goto('/films/heat/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await pause(900);

  const rail = page.locator('.study-rail a[href="#study-leads-to"]');
  await rail.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  await pause(1100);
  await rail.hover();
  await pause(500);
  await rail.click();
  await pause(2000);

  const link = page.locator('#study-leads-to a[href$="#thief"]');
  await link.hover();
  await pause(1000);
  await link.click();
  await expect(page.locator('#thief')).toBeInViewport();
  await pause(2500);
});
