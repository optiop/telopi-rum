import { test, expect } from './fixtures';
import { ROUTES, TABS } from '../src/constants';

test.describe('navigating app', () => {
  test('Real User Monitoring page should render', async ({ gotoPage, page }) => {
    await gotoPage(`/${ROUTES.Home}`);
    await expect(page.getByRole('heading', { name: 'Real User Monitoring' })).toBeVisible();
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
});
