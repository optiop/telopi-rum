import React from 'react';
import { SceneAppPage, SceneRefreshPicker, SceneTimePicker, SceneTimeRange } from '@grafana/scenes';
import { FiltersRow } from './FiltersRow';
import { homeScene, variables } from './homeScene';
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

/**
 * The time range and the filters belong to the page, not to a tab: they show once, above the tabs, and every tab's
 * panels read them. The page is made when the app first renders, not on import, because the filters query the data
 * source an admin chose, which App sets from the plugin's settings.
 */
export function getHomePage() {
  const $variables = variables();

  return new SceneAppPage({
    title: 'Digital Experience',
    url: prefixRoute(ROUTES.Home),
    routePath: `${ROUTES.Home}/*`,
    $timeRange: new SceneTimeRange({ from: 'now-24h', to: 'now' }),
    $variables,
    // In the title's row, so above the filters.
    controls: [
      new SceneTimePicker({ isOnCanvas: true }),
      new SceneRefreshPicker({ intervals: ['30s', '1m', '5m'], isOnCanvas: true }),
    ],
    subTitle: React.createElement(FiltersRow, {
      description: 'How real visitors experience your web apps: traffic, Web Vitals, errors and slow pages.',
      variables: $variables,
    }),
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
}
