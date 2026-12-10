import { SceneAppPage } from '@grafana/scenes';
import { homeScene } from './homeScene';
import { geographyScene } from './geographyScene';
import { comingSoonScene } from './comingSoon';
import { prefixRoute } from '../../utils/utils.routing';
import { ROUTES, TABS } from '../../constants';

// Switching tabs keeps the time range and the filters.
const preserveUrlKeys = [
  'from',
  'to',
  'timezone',
  'refresh',
  'var-app',
  'var-environment',
  'var-page',
  'var-percentile',
];

function tab(title: string, path: string, getScene: () => ReturnType<typeof homeScene>) {
  return new SceneAppPage({
    title,
    url: prefixRoute(path ? `${ROUTES.Home}/${path}` : ROUTES.Home),
    routePath: path,
    preserveUrlKeys,
    getScene,
  });
}

export const homePage = new SceneAppPage({
  title: 'Real User Monitoring',
  url: prefixRoute(ROUTES.Home),
  routePath: `${ROUTES.Home}/*`,
  subTitle: 'How real visitors experience your web apps: traffic, Web Vitals, errors and slow pages.',
  preserveUrlKeys,
  getScene: () => homeScene(),
  tabs: [
    tab('Overview', TABS.Overview, homeScene),
    tab('Performance', TABS.Performance, () =>
      comingSoonScene('Web Vitals in depth: trends, distributions and the pages and devices behind them.')
    ),
    tab('Errors', TABS.Errors, () =>
      comingSoonScene('Every JavaScript error and failed request, grouped, with the sessions and pages they hit.')
    ),
    tab('Sessions', TABS.Sessions, () =>
      comingSoonScene('Individual visits: the pages a visitor saw, how fast they were and what went wrong.')
    ),
    tab('Geography', TABS.Geography, geographyScene),
  ],
});
