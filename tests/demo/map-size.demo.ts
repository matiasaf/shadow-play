import { expect, test } from './fixtures';

// Film cards grow with the number of studies that cite them. Recorded as
// demos/map-size.{mp4,gif}.

test('map size', async ({ page, pause }) => {
  await page.goto('/map/');
  await expect(page.locator('#map-workspace')).toHaveAttribute('data-map-ready', 'true');
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await expect(page.locator('#map-workspace')).toHaveClass(/is-expanded/);
  await pause(700);
  await page.locator('#map-fit').click();
  await pause(2200);

  const biggest = await page.evaluate(() => {
    const nodes = JSON.parse(document.getElementById('graph-data')!.textContent!).nodes as {
      id: string;
      kind: string;
      title: string;
      citedBy: number;
    }[];
    return nodes.filter((item) => item.kind === 'film').sort((a, b) => b.citedBy - a.citedBy)[0]!;
  });
  const box = (await page.locator(`#graph .node[data-id="${biggest.id}"] .film-card`).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y, { steps: 24 });
  await expect(page.locator('#map-tooltip')).toContainText(`cited by ${biggest.citedBy}`);
  await pause(2000);
  await page.mouse.click(x, y);
  await expect(page.locator('#panel-title')).toHaveText(biggest.title);
  await pause(2200);
});
