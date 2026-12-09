import { test, expect } from './fixtures';
import { ROUTES } from '../src/constants';

test.describe('navigating app', () => {
  test('Real User Monitoring page should render', async ({ gotoPage, page }) => {
    await gotoPage(`/${ROUTES.Home}`);
    await expect(page.getByRole('heading', { name: 'Real User Monitoring' })).toBeVisible();
    await expect(page.getByText('Core Web Vitals · p90')).toBeVisible();
    await expect(page.getByTestId('web-vital-lcp')).toBeVisible();
  });
});
