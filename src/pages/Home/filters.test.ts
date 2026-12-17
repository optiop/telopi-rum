import { TimeRange, dateTime } from '@grafana/data';
import { QueryVariable, SceneAppPage, SceneObject, sceneGraph } from '@grafana/scenes';
import { getHomePage } from './homePage';

const HOUR = 3600 * 1000;

/** Apps and environments by how long ago, in hours, they last sent data. */
const APPS: Array<Record<'app' | 'environment', string> & { hoursAgo: number }> = [
  { app: 'shop', environment: 'production', hoursAgo: 0.5 },
  { app: 'optiop.org', environment: 'production', hoursAgo: 10 },
  { app: 'optiop.org', environment: 'staging', hoursAgo: 20 },
];

interface FindOptions {
  range: TimeRange;
  scopedVars: { __sceneObject: { value: { valueOf(): SceneObject } } };
}

// Answers `label_values(...)` like Loki: only with what has data in the time range it is asked for.
const metricFindQuery = jest.fn(async (query: string, { range, scopedVars }: FindOptions) => {
  // A data source fills in the variables itself.
  const filled = sceneGraph.interpolate(scopedVars.__sceneObject.value.valueOf(), query);
  const label = filled.endsWith('environment)') ? 'environment' : 'app';
  const app = filled.match(/app=~`([^`]*)`/)?.[1];
  const found = APPS.filter((a) => Date.now() - a.hoursAgo * HOUR >= range.from.valueOf())
    .filter((a) => app === undefined || new RegExp(`^${app}$`).test(a.app))
    .map((a) => a[label]);
  return [...new Set(found)].map((text) => ({ text }));
});

jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  getDataSourceInstance: async () => ({ uid: 'loki', type: 'loki', metricFindQuery }),
  getDataSourceSrv: () => ({
    getInstanceSettings: () => undefined,
    getList: ({ type }: { type: string }) => [{ uid: type, type }],
  }),
}));

function filter(page: SceneAppPage, name: string) {
  return sceneGraph.lookupVariable(name, page) as QueryVariable;
}

function options(page: SceneAppPage, name: string) {
  return filter(page, name).state.options.map((option) => option.value);
}

function setRange(page: SceneAppPage, hours: number) {
  const to = dateTime();
  const from = dateTime(to.valueOf() - hours * HOUR);
  sceneGraph.getTimeRange(page).onTimeRangeChange({ from, to, raw: { from: `now-${hours}h`, to: 'now' } });
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 50));

// The page holds the filters for every tab, so this covers Overview and Geography alike.
describe('App and Environment filters', () => {
  let page: SceneAppPage;
  let deactivate: () => void;

  beforeEach(async () => {
    page = getHomePage();
    deactivate = page.activate();
    await settled();
  });

  afterEach(() => deactivate());

  it('list the apps of the last 24 hours when the page opens', () => {
    expect(sceneGraph.getTimeRange(page).state).toMatchObject({ from: 'now-24h', to: 'now' });
    expect(options(page, 'app')).toEqual(['shop', 'optiop.org']);
  });

  it('list what has data in the time range, also after it changes', async () => {
    setRange(page, 1);
    await settled();
    expect(options(page, 'app')).toEqual(['shop']);

    setRange(page, 24);
    await settled();
    expect(options(page, 'app')).toEqual(['shop', 'optiop.org']);

    filter(page, 'app').changeValueTo('optiop.org');
    await settled();
    expect(options(page, 'environment')).toEqual(['production', 'staging']);

    setRange(page, 12);
    await settled();
    expect(options(page, 'environment')).toEqual(['production']);
  });

  it('keep the selected app and environment while they have data', async () => {
    setRange(page, 24);
    await settled();
    filter(page, 'app').changeValueTo('optiop.org');
    await settled();
    filter(page, 'environment').changeValueTo('production');
    await settled();

    setRange(page, 12);
    await settled();
    expect(filter(page, 'app').state.value).toBe('optiop.org');
    expect(filter(page, 'environment').state.value).toBe('production');
  });
});
