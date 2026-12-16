import { test, expect } from './fixtures';
import { ROUTES, TABS } from '../src/constants';
import { testIds } from '../src/components/testIds';

test.describe('navigating app', () => {
  test('Digital Experience page should render', async ({ gotoPage, page }) => {
    await gotoPage(`/${ROUTES.Home}`);
    await expect(page.getByRole('heading', { name: 'Digital Experience' })).toBeVisible();
    await expect(page.getByText('Core Web Vitals · p90')).toBeVisible();
    await expect(page.getByTestId('web-vital-lcp')).toBeVisible();
  });

  test('tabs switch between Overview, the coming-soon tabs and Geography', async ({ gotoPage, page }) => {
    await gotoPage(`/${ROUTES.Home}`);
    for (const name of ['Overview', 'Performance', 'Errors', 'Sessions', 'Geography']) {
      await expect(page.getByRole('tab', { name })).toBeVisible();
    }

    await page.getByRole('tab', { name: 'Errors' }).click();
    await expect(page.getByText('Coming soon')).toBeVisible();

    await page.getByRole('tab', { name: 'Geography' }).click();
    await expect(page).toHaveURL(new RegExp(`/${ROUTES.Home}/${TABS.Geography}`));
    await expect(page.getByText('Page loads by country')).toBeVisible();
    await expect(page.getByText('Countries', { exact: true })).toBeVisible();
  });

  test('the time range and the filters show once, above the tabs, on every tab', async ({ gotoPage, page }) => {
    await gotoPage(`/${ROUTES.Home}`);
    const filters = page.getByTestId(testIds.home.filters);
    const timePicker = page.getByTestId('data-testid TimePicker Open Button');

    for (const name of ['Overview', 'Errors', 'Geography']) {
      const tab = page.getByRole('tab', { name });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expect(filters).toHaveCount(1);
      await expect(timePicker).toHaveCount(1);

      // Retried: switching tabs draws the page header again.
      await expect(async () => {
        const [time, row, tabBox] = await Promise.all([
          timePicker.boundingBox(),
          filters.boundingBox(),
          tab.boundingBox(),
        ]);
        expect(time!.y + time!.height).toBeLessThanOrEqual(row!.y);
        expect(row!.y + row!.height).toBeLessThanOrEqual(tabBox!.y);
      }).toPass({ timeout: 10_000 });
    }
  });

  test('a filter keeps its place and size whatever its value, and its value on another tab', async ({
    gotoPage,
    page,
  }) => {
    const longName = 'an-application-with-a-name-far-too-long-for-the-box-it-is-shown-in';
    await gotoPage(`/${ROUTES.Home}?var-app=a`);
    const filters = page.getByTestId(testIds.home.filters);
    const boxes = () => filters.locator('> div').evaluateAll((all) => all.map((el) => el.getBoundingClientRect()));
    await expect(filters.getByText('a', { exact: true })).toBeVisible();
    const before = await boxes();
    // One row.
    expect(new Set(before.map((box) => box.y)).size).toBe(1);

    await filters.getByRole('combobox').first().fill(longName);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`var-app=${longName}`));
    await expect.poll(boxes).toEqual(before);

    // A longer time range label takes nothing from the filters either.
    await gotoPage(`/${ROUTES.Home}?var-app=${longName}&from=2026-01-01T10:00:00.000Z&to=2026-01-02T10:00:00.000Z`);
    await expect(filters.getByText(longName)).toBeVisible();
    await expect.poll(boxes).toEqual(before);

    await page.getByRole('tab', { name: 'Geography' }).click();
    await expect(page).toHaveURL(new RegExp(`${TABS.Geography}.*var-app=${longName}`));
    await expect(filters.getByText(longName)).toBeVisible();
  });
});
