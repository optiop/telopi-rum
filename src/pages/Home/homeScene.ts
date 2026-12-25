import {
  CustomVariable,
  EmbeddedScene,
  PanelBuilders,
  QueryVariable,
  SceneDataTransformer,
  SceneFlexItem,
  SceneFlexLayout,
  SceneQueryRunner,
  SceneVariableSet,
  VizPanel,
  sceneGraph,
} from '@grafana/scenes';
import { VariableRefresh } from '@grafana/data';
import {
  BigValueColorMode,
  BigValueGraphMode,
  DataSourceRef,
  GraphGradientMode,
  GraphThresholdsStyleMode,
  TableCellDisplayMode,
  ThresholdsMode,
} from '@grafana/schema';
import { logsDataSource, metricsDataSource } from '../../dataSources';
import {
  PAGE_PATH,
  clientSpans,
  exceptions,
  matches,
  navigations,
  relabel,
  sessions,
  sessionsOnAnyPage,
  webVital,
} from './queries';
import { PageFilterVariable } from './PageFilterVariable';
import { SectionHeading } from './SectionHeading';
import { ShareBars } from './ShareBars';
import { Percentile, VITALS, getSla } from '../../sla';
import { PERCENTILE_VARIABLE, WebVitalCard } from './WebVitalCard';

interface Query {
  expr: string;
  legendFormat?: string;
}

export function loki(queries: Query[], instant: boolean): SceneQueryRunner {
  return new SceneQueryRunner({
    datasource: logsDataSource(),
    queries: queries.map((q, i) => ({
      refId: String.fromCharCode(65 + i),
      datasource: logsDataSource(),
      queryType: instant ? 'instant' : 'range',
      ...q,
    })),
  });
}

function metrics(expr: string): SceneQueryRunner {
  const datasource: DataSourceRef = metricsDataSource();
  return new SceneQueryRunner({
    datasource,
    queries: [{ refId: 'A', datasource, expr, instant: true, range: false }],
  });
}

// One colour whatever the value: for counts that are neither good nor bad.
function fixed(color: string) {
  return { mode: ThresholdsMode.Absolute, steps: [{ value: -Infinity, color }] };
}

// The headline numbers: each on a gradient of its colour, so the row reads at a glance.
function stat(
  title: string,
  $data: SceneQueryRunner,
  unit: string,
  thresholds: ReturnType<typeof fixed>,
  description?: string
): VizPanel {
  return PanelBuilders.stat()
    .setTitle(title)
    .setDescription(description)
    .setData($data)
    .setUnit(unit)
    .setNoValue('0')
    .setThresholds(thresholds)
    .setOption('graphMode', BigValueGraphMode.None)
    .setOption('colorMode', BigValueColorMode.Background)
    .setOption('reduceOptions', { calcs: ['lastNotNull'], values: false, fields: '' })
    .build();
}

// A share of sessions or requests: green, then orange from 5% and red from 10%.
const failureShare = {
  mode: ThresholdsMode.Absolute,
  steps: [
    { value: -Infinity, color: 'green' },
    { value: 5, color: 'orange' },
    { value: 10, color: 'red' },
  ],
};

// Average page load in ms: green, then orange from 2.5 s and red from 4 s.
const loadTime = {
  mode: ThresholdsMode.Absolute,
  steps: [
    { value: -Infinity, color: 'green' },
    { value: 2500, color: 'orange' },
    { value: 4000, color: 'red' },
  ],
};

function kpis(): SceneFlexLayout {
  const range = '[$__range]';
  const panels = [
    stat('Page loads', loki([{ expr: `sum(count_over_time(${navigations} ${range}))` }], true), 'short', fixed('blue')),
    stat(
      'Sessions',
      loki([{ expr: `sum(count_over_time(${sessions} ${range}))` }], true),
      'short',
      fixed('purple'),
      'Visits that began in this time range. With the Page filter: visits that began on those pages.'
    ),
    stat('JavaScript errors', loki([{ expr: `sum(count_over_time(${exceptions} ${range}))` }], true), 'short', {
      mode: ThresholdsMode.Absolute,
      steps: [
        { value: -Infinity, color: 'green' },
        { value: 1, color: 'red' },
      ],
    }),
    stat(
      'Error sessions',
      loki(
        [
          {
            // Only sessions with an error are grouped by id, so this stays under Loki's 500 series until 500
            // sessions have had one.
            expr: `100 * count(sum by (session_id) (count_over_time(${exceptions} ${range}))) / sum(count_over_time(${sessionsOnAnyPage} ${range}))`,
          },
        ],
        true
      ),
      'percent',
      failureShare,
      'Visits with a JavaScript error, as a share of the visits that began in this time range. Over a few minutes it can read too high, as it includes errors in visits that began earlier. With the Page filter: errors on those pages.'
    ),
    stat(
      'Avg. page load',
      loki([{ expr: `avg(avg_over_time(${navigations} | unwrap event_data_pageLoadTime ${range}))` }], true),
      'ms',
      loadTime
    ),
    stat(
      'Failed requests',
      metrics(
        `100 * sum(increase(${clientSpans(', status_code="STATUS_CODE_ERROR"')}[$__range])) / sum(increase(${clientSpans()}[$__range]))`
      ),
      'percent',
      failureShare
    ),
  ];

  return new SceneFlexLayout({
    direction: 'row',
    height: 110,
    children: panels.map((body) => new SceneFlexItem({ body })),
  });
}

function webVitals(): SceneFlexLayout {
  return new SceneFlexLayout({
    direction: 'row',
    height: 140,
    children: VITALS.map((vital) => new SceneFlexItem({ minWidth: 0, body: new WebVitalCard({ vital }) })),
  });
}

/** Panels whose LCP colours follow the selected experience's SLA. */
export interface PanelRefs {
  lcpChart?: VizPanel;
  /** Tables with an `LCP` column. */
  lcpTables: VizPanel[];
}

/** LCP colours for the selected experience: green up to the SLA target, orange up to the threshold, red past it. */
export function lcpThresholds(percentile: Percentile) {
  const sla = getSla(percentile, 'lcp');
  return {
    mode: ThresholdsMode.Absolute,
    steps: [
      { value: -Infinity, color: 'green' },
      { value: sla.target, color: 'orange' },
      { value: sla.threshold, color: 'red' },
    ],
  };
}

/** Points the LCP chart's SLA lines and the table's LCP colours at the selected percentile's SLA. */
function applyLcpSla(refs: PanelRefs, percentile: Percentile) {
  const thresholds = lcpThresholds(percentile);
  if (refs.lcpChart) {
    const fc = refs.lcpChart.state.fieldConfig;
    refs.lcpChart.setState({ fieldConfig: { ...fc, defaults: { ...fc.defaults, thresholds } } });
  }
  for (const table of refs.lcpTables) {
    const fc = table.state.fieldConfig;
    const overrides = fc.overrides.map((o) =>
      o.matcher.options === 'LCP'
        ? {
            ...o,
            properties: o.properties.map((prop) => (prop.id === 'thresholds' ? { ...prop, value: thresholds } : prop)),
          }
        : o
    );
    table.setState({ fieldConfig: { ...fc, overrides } });
  }
}

/** Keeps the LCP SLA colours in step with the Experience picker while the scene is shown. */
export function followExperience(scene: EmbeddedScene, refs: PanelRefs) {
  scene.addActivationHandler(() => {
    const percentile = sceneGraph.lookupVariable(PERCENTILE_VARIABLE, scene);
    const apply = () => {
      const text = sceneGraph.interpolate(scene, `\${${PERCENTILE_VARIABLE}:text}`);
      applyLcpSla(refs, text === 'p50' || text === 'p99' ? text : 'p90');
    };
    apply();
    const sub = percentile?.subscribeToState(apply);
    return () => sub?.unsubscribe();
  });
}

function traffic(refs: PanelRefs): SceneFlexLayout {
  const loadsAndErrors = PanelBuilders.timeseries()
    .setTitle('Page loads & JavaScript errors')
    .setData(
      loki(
        [
          { expr: `sum(count_over_time(${navigations} [$__auto]))`, legendFormat: 'Page loads' },
          { expr: `sum(count_over_time(${exceptions} [$__auto]))`, legendFormat: 'JS errors' },
        ],
        false
      )
    )
    .setCustomFieldConfig('fillOpacity', 25)
    .setCustomFieldConfig('gradientMode', GraphGradientMode.Opacity)
    .setCustomFieldConfig('showPoints', 'always' as never)
    .setDecimals(0)
    .setOverrides((b) =>
      b
        .matchFieldsByQuery('A')
        .overrideColor({ mode: 'fixed', fixedColor: 'blue' })
        .matchFieldsByQuery('B')
        .overrideColor({ mode: 'fixed', fixedColor: 'red' })
    )
    .build();

  const lcp = PanelBuilders.timeseries()
    .setTitle('LCP ${percentile:text} over time')
    .setData(
      loki(
        [
          {
            expr: `quantile_over_time($${PERCENTILE_VARIABLE}, ${webVital('lcp')} | unwrap lcp [$__auto]) by ()`,
            legendFormat: 'LCP',
          },
        ],
        false
      )
    )
    .setUnit('ms')
    .setColor({ mode: 'fixed', fixedColor: 'green' })
    .setCustomFieldConfig('fillOpacity', 25)
    .setCustomFieldConfig('gradientMode', GraphGradientMode.Opacity)
    .setCustomFieldConfig('showPoints', 'always' as never)
    // The SLA lines follow the experience percentile; see applyLcpSla().
    .setCustomFieldConfig('thresholdsStyle', { mode: GraphThresholdsStyleMode.Dashed })
    .build();
  refs.lcpChart = lcp;

  return new SceneFlexLayout({
    direction: 'row',
    height: 320,
    children: [new SceneFlexItem({ width: '66%', body: loadsAndErrors }), new SceneFlexItem({ body: lcp })],
  });
}

function tables(refs: PanelRefs): SceneFlexLayout {
  const range = '[$__range]';
  const slowestPages = PanelBuilders.table()
    .setTitle('Slowest pages')
    .setData(
      new SceneDataTransformer({
        $data: loki(
          [
            { expr: `sum by (page) (count_over_time(${navigations}${PAGE_PATH} ${range}))` },
            {
              expr: `quantile_over_time($${PERCENTILE_VARIABLE}, ${webVital('lcp')}${PAGE_PATH} | unwrap lcp ${range}) by (page)`,
            },
            { expr: `sum by (page) (count_over_time(${exceptions}${PAGE_PATH} ${range}))` },
          ],
          true
        ),
        transformations: [
          { id: 'merge', options: {} },
          {
            id: 'organize',
            options: {
              excludeByName: { Time: true },
              indexByName: { page: 0, 'Value #A': 1, 'Value #B': 2, 'Value #C': 3 },
              renameByName: { page: 'Page', 'Value #A': 'Loads', 'Value #B': 'LCP', 'Value #C': 'Errors' },
            },
          },
          { id: 'sortBy', options: { sort: [{ field: 'LCP', desc: true }] } },
        ],
      })
    )
    .setNoValue('0')
    .setOverrides((b) =>
      b
        .matchFieldsWithName('LCP')
        .overrideUnit('ms')
        .overrideDecimals(2)
        .overrideThresholds(lcpThresholds('p90'))
        .overrideCustomFieldConfig('cellOptions', { type: TableCellDisplayMode.ColorText })
        .overrideCustomFieldConfig('width', 100)
        .matchFieldsWithName('Loads')
        .overrideDecimals(0)
        .overrideCustomFieldConfig('width', 80)
        .matchFieldsWithName('Errors')
        .overrideDecimals(0)
        .overrideCustomFieldConfig('width', 80)
    )
    .build();
  refs.lcpTables.push(slowestPages);

  // The error's text is the field `value`.
  const byMessage = (count: string) => `sum by (message) (${relabel(count, 'message', 'value')})`;
  const topErrors = PanelBuilders.table()
    .setTitle('Top JavaScript errors')
    .setData(
      new SceneDataTransformer({
        $data: loki(
          [
            { expr: `topk(10, ${byMessage(`sum by (value) (count_over_time(${exceptions} ${range}))`)})` },
            {
              expr: byMessage(
                `count by (value) (sum by (value, session_id) (count_over_time(${exceptions} ${range})))`
              ),
            },
          ],
          true
        ),
        transformations: [
          { id: 'merge', options: {} },
          {
            id: 'organize',
            options: {
              excludeByName: { Time: true },
              indexByName: { message: 0, 'Value #A': 1, 'Value #B': 2 },
              renameByName: { message: 'Error', 'Value #A': 'Count', 'Value #B': 'Sessions' },
            },
          },
          { id: 'sortBy', options: { sort: [{ field: 'Count', desc: true }] } },
        ],
      })
    )
    .setDecimals(0)
    .setOverrides((b) =>
      b
        .matchFieldsWithName('Count')
        .overrideCustomFieldConfig('width', 80)
        .matchFieldsWithName('Sessions')
        .overrideCustomFieldConfig('width', 90)
    )
    .build();

  return new SceneFlexLayout({
    direction: 'row',
    height: 300,
    children: [new SceneFlexItem({ body: slowestPages }), new SceneFlexItem({ body: topErrors })],
  });
}

/** Page loads per value of a Faro field. */
export const loadsBy = (field: string) => `sum by (${field}) (count_over_time(${navigations} [$__range]))`;

/** Share of page loads per value of a Faro field, for example per browser, or of a label `expr` makes of one. */
export function share(title: string, by: string, color: string, expr = loadsBy(by)): ShareBars {
  return new ShareBars({ title, by, color, $data: loki([{ expr }], true) });
}

function audience(): SceneFlexLayout {
  const desktop = relabel(loadsBy('browser_mobile'), 'device', 'browser_mobile', '.*', 'Desktop');
  const device = `sum by (device) (${relabel(desktop, 'device', 'browser_mobile', 'true', 'Mobile')})`;
  return new SceneFlexLayout({
    direction: 'row',
    height: 220,
    children: [
      new SceneFlexItem({ body: share('Browsers', 'browser_name', 'blue') }),
      new SceneFlexItem({ body: share('Devices', 'device', 'purple', device) }),
      new SceneFlexItem({ body: share('Operating systems', 'browser_os', 'green') }),
    ],
  });
}

/**
 * The filters, which the page holds for all its tabs. App and Environment list what has data in the time range, so
 * they load again when it changes.
 */
export function variables(): SceneVariableSet {
  return new SceneVariableSet({
    variables: [
      new QueryVariable({
        name: 'app',
        label: 'App',
        datasource: logsDataSource(),
        query: 'label_values({source="faro"}, app)',
        refresh: VariableRefresh.onTimeRangeChanged,
      }),
      new QueryVariable({
        name: 'environment',
        label: 'Environment',
        datasource: logsDataSource(),
        query: `label_values({source="faro", ${matches('app')}}, environment)`,
        refresh: VariableRefresh.onTimeRangeChanged,
        includeAll: true,
        defaultToAll: true,
        allValue: '.*',
      }),
      new PageFilterVariable({ name: 'page', label: 'Page', value: '' }),
      // Which visits to judge: the typical one (p50), the slow ones (p90) or the worst (p99).
      new CustomVariable({
        name: PERCENTILE_VARIABLE,
        label: 'Experience',
        query: 'p50 : 0.5, p90 : 0.9, p99 : 0.99',
        value: '0.9',
        text: 'p90',
      }),
    ],
  });
}

export function homeScene(): EmbeddedScene {
  const refs: PanelRefs = { lcpTables: [] };
  const scene = new EmbeddedScene({
    body: new SceneFlexLayout({
      direction: 'column',
      children: [
        kpis(),
        new SceneFlexItem({ height: 24, body: new SectionHeading({ title: 'Core Web Vitals · ${percentile:text}' }) }),
        webVitals(),
        traffic(refs),
        tables(refs),
        audience(),
      ],
    }),
  });
  followExperience(scene, refs);

  return scene;
}
