import pluginJson from './plugin.json';

export const PLUGIN_BASE_URL = `/a/${pluginJson.id}`;

export enum ROUTES {
  Home = 'home',
}

/** The tabs of the Home page, as paths under it; Overview is the page itself. */
export enum TABS {
  Overview = '',
  Performance = 'performance',
  Errors = 'errors',
  Sessions = 'sessions',
  Geography = 'geography',
}
